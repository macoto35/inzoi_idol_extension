window.mountZoiPopCommunity = function (main, api) {
    'use strict';

    main.innerHTML = 
    '<div class="community-heading">' +
        '<h2 class="community-title">' + ZoiPopText('팬 커뮤') + '</h2>' +
        '<div class="timeline-buttons">' +
            '<span class="timeline-indicator" role="status">AI OFF</span>' +
            '<button type="button" class="timeline-settings" aria-expanded="false">' + ZoiPopText('AI 설정') + '</button>' +
        '</div>' +
    '</div>' +
    '<div class="timeline-queue">' +
        '<div class="timeline-queue-actions">' +
            '<button type="button" class="timeline-retry" aria-describedby="timeline-retry-reason" disabled>' + ZoiPopText('생성 / 재시도') + '</button>' +
            '<span class="timeline-count">' + ZoiPopText('대기 중인 버블리 글 ') + '0</span>' +
        '</div>' +
        '<div id="timeline-retry-reason" role="status" style="display:none"></div>' +
    '</div>' +
    '<div class="timeline-options" style="display:none">' +
        '<div class="local-connection">' +
            '<input class="local-code" type="password" autocomplete="off" aria-label="' + ZoiPopText('로컬 연결 코드') + '" placeholder="' + ZoiPopText('로컬 연결 코드') + '">' +
            '<button type="button" class="local-connect">' + ZoiPopText('연결') + '</button>' +
        '</div>' +
        '<div class="timeline-policy">' +
            '<label>' + ZoiPopText('일일 생성 요청 한도 (최대 100)') + ' <input class="timeline-limit" type="text" inputmode="numeric" value="10" disabled></label>' +
        '</div>' +
        '<p>' + ZoiPopText('새 글은 대기열에 쌓입니다. 생성 / 재시도를 누르면 그때 대기 중인 글의 AI 반응을 생성합니다.') + '</p>' +
        '<div class="timeline-consent">' +
            '<p>' + ZoiPopText('생성 / 재시도를 누르면 대기열에 있는 팀원들의 버블리 글과 태그, 활동명, 팀 이름, 가상 팬 정보를 Codex에 보냅니다. 구독 사용량이 소모됩니다.') + '</p>' +
            '<button type="button" class="timeline-enable">' + ZoiPopText('새 글에 AI 켜기') + '</button>' +
        '</div>' +
        '<div class="timeline-opt-out" style="display:none">' +
            '<p id="timeline-disable-warning">' + ZoiPopText('AI를 끄면 이 팀의 생성 대기열이 삭제됩니다.') + '</p>' +
            '<button type="button" class="timeline-disable" aria-describedby="timeline-disable-warning">' + ZoiPopText('팀 AI 끄기') + '</button>' +
        '</div>' +
    '</div>' +
    '<div class="connection-status" role="status"></div>' +
    '<div class="timeline-status" role="status"></div>' +
    '<button type="button" class="ai-usage"></button>' +
    '<div class="usage-detail" style="display:none"></div>' +
    '<article class="fan-post timeline-loading" hidden aria-busy="true">' +
        '<span class="timeline-spinner" aria-hidden="true"></span>' +
        '<span class="timeline-progress" role="status"></span>' +
        '<button type="button" class="timeline-cancel">' + ZoiPopText('생성 취소') + '</button>' +
    '</article>' +
    '<div class="community-status" role="status"></div>' +
    '<div class="community-list"></div>';
    var timeline, nextScan = 0;
    var status = main.querySelector('.community-status');
    var list = main.querySelector('.community-list');
    var version = 0;
    var timer, polling, current, loading, notice;
    var rows = [];
    var publishedPosts = new WeakSet();
    var renderedPosts = new WeakMap();
    var now;
    var LIMIT = 50;

    function setStatus(message) {
        status.textContent = message;
        status.style.display = message ? 'block' : 'none';
    }

    function field(obj, key) {
        if (!obj) return;
        if (key === 'Id' && obj.iD !== undefined) return obj.iD;
        var lower = key.charAt(0).toLowerCase() + key.slice(1);
        return obj[key] === undefined ? obj[lower] : obj[key];
    }

    // Serialize reads by author within the community mailbox.
    var reading = Promise.resolve();
    function readFeeds(id) {
        var owner = api.currentId;
        var result = reading.then(function () {
            if (owner !== api.currentId) throw new Error('Selection changed');
            return fetchFeeds(id, owner);
        });
        reading = result.catch(function () {});
        return result;
    }

    async function fetchFeeds(id, owner) {
        var fame = await api.cli('entity.reflect', { entity_id: id, component: 'FB2FameComponent' })
            .catch(function () { return {}; });
        fame = fame || {};
        var feeds = field(fame, 'MyFeeds');
        if (!Array.isArray(feeds) || (!feeds.length && id !== owner) || (feeds.length && !feeds.some(function (feed) { return field(feed, 'Id') > 0; }))) {
            if (api.currentId !== owner) throw new Error('Selection changed');
            var token = 'community_' + owner + '_' + Date.now() + '_' + id;
            var reply = await api.sendCommunityRequest(token, 2200);
            if (!reply) {
                if (api.currentId !== owner) throw new Error('Selection changed');
                token = 'communitycache_' + owner + '_' + Date.now() + '_' + id;
                reply = await api.sendCommunityRequest(token, 2400);
            }
            if (!reply) throw new Error(ZoiPopText('Lua 응답이 없어요. ModKit에서 스크립트 프리뷰를 시작하거나 다시 로드해 주세요.'));
            var raw = reply.slice(token.length + 1);
            if (raw === 'failed') throw new Error(ZoiPopText('Lua에서 버블리 게시글을 읽지 못했어요.'));
            try {
                feeds = JSON.parse(raw);
            } catch (error) {
                throw new Error(ZoiPopText('버블리 응답 형식을 읽지 못했어요.'));
            }
        }
        if (!Array.isArray(feeds)) throw new Error(ZoiPopText('버블리 목록 확인 실패'));
        var followers = field(fame, 'SNSFollowerCount'); // sNSFollowerCount in UE reflection
        if (followers == null) followers = fame.snsFollowerCount;
        if (followers == null) followers = field(fame, 'FameFollower');
        return {
            fame: field(fame, 'FamePoint'),
            reputation: field(fame, 'ReputationPoint'),
            followers: Number(followers) || 0,
            feeds: feeds.map(function (feed) {
                var author = api.idValue(field(feed, 'EntityId'));
                var key = field(feed, 'Id');
                if (!(key > 0) || (author > 0 && author !== id)) return null;
                return {
                    id: String(key), ticks: Number(field(feed, 'CreatedTicks')) || 0,
                    body: field(feed, 'Body') || '', activity: field(feed, 'FeedId') || '',
                    tags: Array.isArray(field(feed, 'HashTagTextIds')) ? field(feed, 'HashTagTextIds') : [],
                    photo: !!field(feed, 'PhotoId'),
                    likes: Number(field(feed, 'LikeCount')) || 0
                };
            }).filter(Boolean).sort(function (a, b) { return b.ticks - a.ticks || b.id - a.id; })
        };
    }

    async function describe(feed) {
        var keys = feed.tags.slice();
        var title, body;
        if (!feed.body && feed.activity && feed.activity !== 'None') {
            for (var i = 0; i < 2; i++) {
                var row = await api.cli('data.table_get', {
                    alias: i ? 'SNSEventFeed' : 'SNSMyFeed', row: feed.activity
                }).catch(function () { return null; });
                if (!row) continue;
                title = field(row, 'EventTitleTextId');
                var entries = field(field(row, 'FeedData'), 'BodyTextList') || [];
                // A random candidate is not necessarily the text shown in Bubbly.
                body = entries.length === 1 && field(entries[0], 'TextId') || field(row, 'EventScriptTextId');
                if (title || body) break;
            }
            if (title) keys.push(title);
            if (body) keys.push(body);
        }
        var strings = keys.length ? await api.cli('l10n.get', { keys: JSON.stringify(keys) })
            .catch(function () { return {}; }) : {};
        function localized(key) {
            var value = key && strings && strings[key];
            return value && value !== key && !/[{}]/.test(value) ? value : '';
        }
        var tags = feed.tags.map(localized).filter(Boolean).join(' ');
        var text = feed.body || localized(title) || localized(body) || tags;
        // Keep public text separate from classifier keys and the generic UI fallback.
        var activityText = [localized(title), localized(body)].filter(function (value, index, values) {
            return value && values.indexOf(value) === index;
        }).join(' ');
        feed.publicText = (typeof feed.body === 'string' && feed.body.trim()) || activityText || tags;
        feed.publicTags = tags === feed.publicText ? '' : tags;
        feed.description = [text, tags, localized(body)].join(' ');
        feed.context = [feed.description, feed.activity, keys.join(' ')].join(' ');
        return text || (feed.photo ? '' : ZoiPopText('새로운 활동 소식'));
    }

    function flatten(groups) {
        var result = [];
        groups.forEach(function (group) {
            group.posts.forEach(function (post) { result.push({ source: group, post: post }); });
        });
        return result.sort(function (a, b) {
            return b.post.minute - a.post.minute || b.source.ticks - a.source.ticks || b.source.id - a.source.id;
        });
    }

    async function merge(existing, data, minute, request, author) {
        var groups = existing.slice();
        var newest = data.feeds[0];
        if (!newest) return existing;
        var saved = flatten(existing);
        var recent = saved.slice(0, 4).map(function (row) { return row.post.text; });
        var team = api.activeTeam;
        var names = team && team.memberNames || {};
        var idol = names[author] || ZoiPopText('최애');
        var partners = team ? team.ids.filter(function (id) {
            return id !== author && names[id];
        }).map(function (id) { return names[id]; }) : [];
        var releases = (wf.state.goods && wf.state.goods.items || []).filter(function (item) {
            return team && item.careerId === team.careerId && item.teamId === team.teamId &&
                item.memberIds.indexOf(author) >= 0;
        });
        // Compare against a retained post only. Older saves have no score snapshot.
        var previous = existing.reduce(function (latest, group) {
            return !latest || group.ticks > latest.ticks ? group : latest;
        }, null);
        var oldest = groups.reduce(function (t, g) { return Math.min(t, g.ticks); }, Infinity);
        var full = saved.length >= LIMIT;
        // Seventeen sources supply at least 50 reactions. Never replay older sources as new.
        var regularCount = Math.ceil(LIMIT / 3);
        var pendingSources = timeline ? new Set(timeline.scanCandidates(author, data.feeds)) : new Set();
        var candidates = data.feeds.filter(function (feed, index) { return index < regularCount || pendingSources.has(feed); });
        var memories = window.ZoiPopTopics.history(data.feeds);
        for (var i = 0; i < candidates.length; i++) {
            var feed = candidates[i];
            if (request !== version) return existing;
            var needsAI = timeline && timeline.needsScan(author, feed);
            if (full && feed.ticks < oldest && !needsAI) continue;
            var existingGroup = groups.find(function (group) { return group.id === feed.id; });
            if (existingGroup && !needsAI) continue;
            // UE FDateTime uses 100 ns ticks. Preserve relative ages if the game clock
            // reports a day index with a different epoch from the SNS timestamp.
            var created = Math.floor(feed.ticks / 600000000);
            var age = Math.floor((newest.ticks - feed.ticks) / 600000000);
            feed.minute = created > 0 && created <= minute && minute - created < 1440 * 365
                ? created : minute - age;
            var quote = await describe(feed);
            feed.topic = window.ZoiPopTopics.classify(feed);
            if (existingGroup) {
                feed.standardGroup = existingGroup;
                continue;
            }
            feed.memory = window.ZoiPopTopics.recall(feed, memories);
            var prior = data.feeds[data.feeds.indexOf(feed) + 1];
            var newer = previous && feed.ticks > previous.ticks;
            var lastTicks = Math.max(prior ? prior.ticks : 0, newer ? previous.ticks : 0);
            feed.afterBreak = lastTicks > 0 && feed.ticks - lastTicks >= 3 * 1440 * 600000000;
            feed.release = releases.some(function (item) {
                return feed.minute >= item.registered && feed.minute - item.registered < 1440;
            });
            feed.rising = newer && data.fame > previous.fame;
            feed.falling = newer && data.reputation < previous.reputation;
            feed.famous = data.fame >= 300;
            feed.unpopular = data.reputation <= -36;
            feed.standardGroup = {
                id: feed.id, ticks: feed.ticks, quote: Array.from(quote).slice(0, 160).join(''),
                fame: data.fame, reputation: data.reputation,
                photo: feed.photo, posts: window.ZoiPopReactions(feed, data.followers, recent, idol, partners)
            };
            groups.push(feed.standardGroup);
        }
        // Count delayed posts too. Store the original quote only once per source.
        var all = flatten(groups);
        var published = all.filter(function (row) { return row.post.minute <= minute; });
        var pending = all.filter(function (row) { return row.post.minute > minute; }).reverse();
        // A burst of posts must not crowd every visible reaction out of the timeline.
        var visible = Math.min(published.length, regularCount, candidates.length);
        var kept = published.slice(0, visible).concat(pending, published.slice(visible)).slice(0, LIMIT)
            .map(function (row) { return row.post; });
        return groups.map(function (group) {
            if (timeline && timeline.keeps(author, group.id)) return group;
            return Object.assign({}, group, {
                posts: group.posts.filter(function (post) { return kept.indexOf(post) >= 0; })
            });
        }).filter(function (group) { return group.posts.length; });
    }

    function add(parent, tag, cls, text) {
        var node = document.createElement(tag);
        node.className = cls;
        node.textContent = text;
        parent.appendChild(node);
        return node;
    }

    function timeLabel(post) {
        var age = Math.max(0, now - post.minute);
        return age >= 1440 ? Math.floor(age / 1440) + ZoiPopText('일 전') :
            age >= 60 ? Math.floor(age / 60) + ZoiPopText('시간 전') : age ? age + ZoiPopText('분 전') : ZoiPopText('방금');
    }

    // Keep the original save and Bubbly text intact, including pre-update fan posts.
    function displayText(text) {
        return text.replace(/📷|📸/g, ZoiPopText('[사진]')).replace(/🤍|💙|❤|♥|♡/g, ZoiPopText('[하트]'))
            .replace(/📌/g, ZoiPopText('[공지]')).replace(/📝/g, ZoiPopText('[기록]')).replace(/⭐|🌟|:star:/g, ZoiPopText('[별]'))
            .replace(/[\uD83C-\uD83E][\uDC00-\uDFFF]|[\u2600-\u27BF]/g, ZoiPopText('[이모지]'))
            .replace(/[\uFE0E\uFE0F\u200D]/g, '');
    }

    function renderPost(row) {
        var post = row.post;
        var source = row.source;
        var card = document.createElement('article');
        card.className = 'fan-post';
        var header = add(card, 'div', 'post-header', '');
        var name = add(header, post.fan ? 'button' : 'span', 'post-name', post.name);
        if (post.fan) {
            name.type = 'button';
            var profile = add(card, 'div', 'fan-profile', post.fan);
            profile.style.display = 'none';
            name.addEventListener('click', function () {
                profile.style.display = profile.style.display === 'none' ? 'block' : 'none';
            });
        }
        if (post.ai) add(header, 'span', 'post-ai', 'AI');
        add(header, 'span', 'post-handle', post.handle);
        row.time = add(header, 'span', 'post-time', timeLabel(post));
        if (post.replyTo) {
            var parent = source.posts.find(function (p) { return p.handle === post.replyTo; });
            add(card, 'div', 'fan-reply', '↳ ' + post.replyTo + (parent ? '  “' + displayText(parent.text) + '”' : ''));
        }
        add(card, 'div', 'post-body', displayText(post.text));
        var quote = add(card, 'div', 'post-quote', '');
        add(quote, 'div', 'quote-title', (row.author ? row.author + ' · ' : '') + ZoiPopText('버블리') + (source.photo ? ZoiPopText('  ·  사진 첨부') : ''));
        if (source.quote) add(quote, 'div', 'quote-text', displayText(source.quote));
        var actions = add(card, 'div', 'post-actions', '');
        add(actions, 'span', '', ZoiPopText('댓글 ') + post.replies);
        add(actions, 'span', '', ZoiPopText('공유 ') + post.shares);
        var like = add(actions, 'button', 'post-like', '');
        like.type = 'button';
        var likeLabel = add(like, 'span', 'post-like-label', '');
        function update() {
            like.setAttribute('aria-pressed', String(!!post.liked));
            var label = post.liked ? ZoiPopText('좋아요 취소') : ZoiPopText('좋아요');
            likeLabel.textContent = label + ' ' + (post.likes + (post.liked ? 1 : 0));
            like.setAttribute('aria-label', label);
        }
        like.addEventListener('click', function () {
            post.liked = !post.liked;
            update();
        });
        update();
        return card;
    }

    function isPublished(post) {
        if (now == null || post.minute <= now) publishedPosts.add(post);
        return publishedPosts.has(post);
    }

    function render(message) {
        notice = message;
        var top = main.scrollTop;
        var nextNode = list.firstChild;
        var hasPending = false;
        var visible = {};
        rows.forEach(function (row) {
            if (timeline && timeline.isPending(row.post)) {
                hasPending = true;
                return;
            }
            if (!isPublished(row.post)) return;
            visible[row.member] = (visible[row.member] || 0) + 1;
            if (visible[row.member] > LIMIT) return;
            var post = row.post;
            var parent = post.replyTo && row.source.posts.find(function (item) { return item.handle === post.replyTo; });
            var signature = JSON.stringify([post.name, post.handle, post.text, post.ai,
                post.replyTo, parent && parent.text, post.fan, row.author]);
            var cached = renderedPosts.get(post);
            if (!cached || cached.signature !== signature) {
                if (cached && cached.card.parentNode === list) {
                    if (cached.card === nextNode) nextNode = nextNode.nextSibling;
                    list.removeChild(cached.card);
                }
                cached = { card: renderPost(row), time: row.time, signature: signature };
                renderedPosts.set(post, cached);
            }
            row.time = cached.time;
            row.time.textContent = timeLabel(post);
            if (cached.card === nextNode) nextNode = nextNode.nextSibling;
            else list.insertBefore(cached.card, nextNode);
        });
        while (nextNode) {
            var unused = nextNode;
            nextNode = nextNode.nextSibling;
            list.removeChild(unused);
        }
        setStatus(message || (list.firstChild || hasPending ? '' : ZoiPopText('버블리에 소식을 올리면 여기에 팬들의 반응이 모여요.')));
        main.scrollTop = top;
    }

    async function clock() {
        var time = await api.cli('environment.get_time');
        var value = time.day * 1440 + time.hour * 60 + Number(time.minute);
        if (!Number.isSafeInteger(value)) throw new Error(ZoiPopText('게임 시간 확인 실패'));
        return value;
    }

    function fits() {
        return encodeURIComponent(JSON.stringify(wf.state)).replace(/%../g, '.').length <= 990000;
    }

    function viewRows(id) {
        var names = api.activeTeam && api.activeTeam.memberNames || {};
        var ids = timeline ? timeline.members(id) : [id];
        var result = [];
        ids.forEach(function (author) {
            var items = flatten((wf.state.community || {})[author] || []);
            items.forEach(function (row) {
                row.member = author;
                if (ids.length > 1) row.author = names[author] || ZoiPopText('멤버') + (ids.indexOf(author) + 1);
            });
            result = result.concat(items);
        });
        return result.sort(function (a, b) { return b.post.minute - a.post.minute || b.source.ticks - a.source.ticks; });
    }

    async function scan(request, id, minute, background, incremental) {
        nextScan = Date.now() + 15000;
        var pref = timeline && timeline.setting();
        var ids = timeline ? timeline.members(id) : [id];
        var store = wf.state.community || (wf.state.community = {});
        var entries = [], failed = false;
        function stale() {
            return request !== version || id !== api.currentId || (timeline && pref !== timeline.setting());
        }
        for (var i = 0; i < ids.length; i++) {
            var author = ids[i];
            if (stale()) return;
            var data;
            try { data = await readFeeds(author); }
            catch (error) {
                if (ids.length === 1) throw error;
                failed = true;
                continue;
            }
            if (stale()) return;
            var groups = store[author] || [];
            if (incremental && (!data.feeds.length || (groups.some(function (g) { return g.id === data.feeds[0].id; }) &&
                !(timeline && timeline.needsScan(author, data.feeds[0]))))) continue;
            var next = await merge(groups, data, minute, request, author);
            entries.push({ id: author, feeds: data.feeds, before: groups, groups: next });
        }
        if (stale() || (incremental && !entries.length)) return;
        entries.forEach(function (entry) { store[entry.id] = entry.groups; });
        if (!fits()) {
            entries.forEach(function (entry) { store[entry.id] = entry.before; });
            throw new Error(ZoiPopText('저장 공간이 부족해 새 글을 저장하지 못했어요.'));
        }
        if (pref) timeline.observe(entries);
        if (!background) {
            rows = viewRows(id);
            render(failed ? ZoiPopText('일부 멤버의 버블리를 읽지 못했어요.') : '');
        }
    }

    async function onAppOpen() {
        var id = api.currentId;
        if (!timeline || !id || !wf.state.communityAI) return;
        timeline.bind(id);
        if (!timeline.enabled(id)) {
            timeline.ready();
            return;
        }
        var request = ++version;
        try {
            var minute = await clock();
            if (request === version && id === api.currentId) await scan(request, id, minute, true);
        } catch (error) { console.warn('[ZoiPop] Team Bubbly refresh failed', api.errorText(error)); }
        finally { if (request === version) timeline.ready(); }
    }

    function resume() {
        if (timer || polling === version || loading || !current || document.hidden || main.style.display === 'none') return;
        var request = version;
        timer = setTimeout(async function () {
            timer = null;
            if (document.hidden || request !== version) return;
            polling = request;
            try {
                var minute = await clock().catch(function () { return null; });
                if (request !== version) return;
                if (minute != null && minute !== now) {
                    var changed = rows.some(function (row) {
                        return row.post.minute <= minute && !publishedPosts.has(row.post);
                    });
                    now = minute;
                    if (changed) render(notice);
                    else rows.forEach(function (row) {
                        if (row.time) row.time.textContent = timeLabel(row.post);
                    });
                }
                if (minute != null && timeline && timeline.enabled(current) && Date.now() >= nextScan) {
                    try { await scan(request, current, minute, false, true); }
                    catch (error) { console.warn('[ZoiPop] Bubbly refresh failed'); }
                }
            } finally {
                if (polling === request) polling = null;
                if (request === version) resume();
            }
        }, 3000);
    }

    function stop() {

        version++;
        clearTimeout(timer);
        timer = null;
        loading = false;
    }

    async function refresh(entityId) {
        stop();

        if (timeline) timeline.loading();
        var request = version;
        loading = true;
        if (!list.firstChild) setStatus(ZoiPopText('팬들의 글을 불러오는 중…'));
        await api.refresh(entityId);
        if (request !== version) return;
        var id = api.currentId;
        if (current !== id) {
            list.innerHTML = '';
            now = null;
            main.scrollTop = 0;
        }
        current = id;
        if (timeline) timeline.bind(id);
        rows = [];
        if (!id) {
            list.innerHTML = '';
            loading = false;
            setStatus(ZoiPopText('직업이 아이돌 연습생 이상이어야 볼 수 있습니다.'));
            if (timeline) timeline.ready();
            return;
        }
        rows = viewRows(id);
        var step = ZoiPopText('게임 시간 확인');
        try {
            var minute = await clock();
            if (request !== version) return;
            now = minute;
            render();
            step = ZoiPopText('버블리 조회');
            await scan(request, id, minute);
        } catch (error) {
            if (request === version) {
                var reason = api.errorText(error);
                console.warn('[ZoiPop] 팬 커뮤 ' + step + ' 실패', reason);
                render(step + ZoiPopText(' 실패 · ') + reason.slice(0, 150));
            }
        } finally {
            if (request === version) {
                if (timeline) timeline.ready();

                loading = false;
                resume();
            }
        }
    }

    var restore = window._onStateLoaded;
    window._onStateLoaded = function (state) {
        stop();
        if (timeline) timeline.reset();

        current = now = null;
        rows = [];
        publishedPosts = new WeakSet();
        renderedPosts = new WeakMap();
        list.innerHTML = '';
        if (restore) restore(state);
        if (main.style.display !== 'none') refresh();
    };
    if (window.ZoiPopAI) {
        try {
            timeline = window.ZoiPopAI.mount(main, api, readFeeds, function () {
                if (!loading && current === api.currentId && main.style.display !== 'none') {
                    rows = viewRows(current);
                    render(notice);
                }
            }, fits);
        } catch (error) { console.warn('[ZoiPop] AI timeline unavailable'); }
    }
    return { onAppOpen: onAppOpen, refresh: refresh, resume: resume, stop: stop,
        selectionChanged: function (id) { if (timeline) timeline.selectionChanged(id); } };
};
