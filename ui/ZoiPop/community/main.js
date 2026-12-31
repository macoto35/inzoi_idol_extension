window.mountZoiPopCommunity = function (main, api) {
    'use strict';

    main.innerHTML = '<h2 class="community-title">' + ZoiPopText('팬 커뮤') + '</h2>' +
        '<div class="community-status" role="status"></div><div class="community-list"></div>';
    var status = main.querySelector('.community-status');
    var list = main.querySelector('.community-list');
    var version = 0;
    var timer, current, loading, notice;
    var rows = [];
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

    async function readFeeds(id) {
        var fame = await api.cli('entity.reflect', { entity_id: id, component: 'FB2FameComponent' })
            .catch(function () { return {}; });
        fame = fame || {};
        var feeds = field(fame, 'MyFeeds');
        if (!Array.isArray(feeds) || (feeds.length && !feeds.some(function (feed) { return field(feed, 'Id') > 0; }))) {
            var token = 'community_' + id + '_' + Date.now();
            var reply = await api.sendRequest(token, 2200);
            if (!reply) {
                if (api.currentId !== id) return { feeds: [] };
                token = 'communitycache_' + id + '_' + Date.now();
                reply = await api.sendRequest(token, 2400);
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

    async function merge(existing, data, minute, request) {
        var groups = existing.slice();
        var newest = data.feeds[0];
        if (!newest) return existing;
        var saved = flatten(existing);
        var recent = saved.slice(0, 4).map(function (row) { return row.post.text; });
        var team = api.activeTeam;
        var names = team && team.memberNames || {};
        var idol = names[api.currentId] || ZoiPopText('최애');
        var partners = team ? team.ids.filter(function (id) {
            return id !== api.currentId && names[id];
        }).map(function (id) { return names[id]; }) : [];
        var releases = (wf.state.goods && wf.state.goods.items || []).filter(function (item) {
            return team && item.careerId === team.careerId && item.teamId === team.teamId &&
                item.memberIds.indexOf(api.currentId) >= 0;
        });
        // Compare against a retained post only. Older saves have no score snapshot.
        var previous = existing.reduce(function (latest, group) {
            return !latest || group.ticks > latest.ticks ? group : latest;
        }, null);
        var oldest = groups.reduce(function (t, g) { return Math.min(t, g.ticks); }, Infinity);
        var full = saved.length >= LIMIT;
        // Seventeen sources supply at least 50 reactions. Never replay older sources as new.
        var candidates = data.feeds.slice(0, Math.ceil(LIMIT / 3));
        var memories = window.ZoiPopTopics.history(data.feeds);
        for (var i = 0; i < candidates.length; i++) {
            var feed = candidates[i];
            if (request !== version) return existing;
            if (full && feed.ticks < oldest) break;
            if (groups.some(function (g) { return g.id === feed.id; })) continue;
            // UE FDateTime uses 100 ns ticks. Preserve relative ages if the game clock
            // reports a day index with a different epoch from the SNS timestamp.
            var created = Math.floor(feed.ticks / 600000000);
            var age = Math.floor((newest.ticks - feed.ticks) / 600000000);
            feed.minute = created > 0 && created <= minute && minute - created < 1440 * 365
                ? created : minute - age;
            var quote = await describe(feed);
            feed.topic = window.ZoiPopTopics.classify(feed);
            feed.memory = window.ZoiPopTopics.recall(feed, memories);
            var prior = data.feeds[i + 1];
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
            groups.push({
                id: feed.id, ticks: feed.ticks, quote: Array.from(quote).slice(0, 160).join(''),
                fame: data.fame, reputation: data.reputation,
                photo: feed.photo, posts: window.ZoiPopReactions(feed, data.followers, recent, idol, partners)
            });
        }
        // Count delayed posts too. Store the original quote only once per source.
        var all = flatten(groups);
        var published = all.filter(function (row) { return row.post.minute <= minute; });
        var pending = all.filter(function (row) { return row.post.minute > minute; }).reverse();
        // A burst of posts must not crowd every visible reaction out of the timeline.
        var visible = Math.min(published.length, candidates.length);
        var kept = published.slice(0, visible).concat(pending, published.slice(visible)).slice(0, LIMIT)
            .map(function (row) { return row.post; });
        return groups.map(function (group) {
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
        var card = add(list, 'article', 'fan-post', '');
        var header = add(card, 'div', 'post-header', '');
        add(header, 'span', 'post-name', post.name);
        add(header, 'span', 'post-handle', post.handle);
        row.time = add(header, 'span', 'post-time', timeLabel(post));
        add(card, 'div', 'post-body', displayText(post.text));
        var quote = add(card, 'div', 'post-quote', '');
        add(quote, 'div', 'quote-title', ZoiPopText('버블리') + (source.photo ? ZoiPopText('  ·  사진 첨부') : ''));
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
    }

    function render(message) {
        notice = message;
        var top = main.scrollTop;
        list.innerHTML = '';
        rows.filter(function (row) { return now == null || row.post.minute <= now; }).forEach(renderPost);
        setStatus(message || (list.firstChild ? '' : ZoiPopText('버블리에 소식을 올리면 여기에 팬들의 반응이 모여요.')));
        main.scrollTop = top;
    }

    async function clock() {
        var time = await api.cli('environment.get_time');
        var value = time.day * 1440 + time.hour * 60 + Number(time.minute);
        if (!Number.isSafeInteger(value)) throw new Error(ZoiPopText('게임 시간 확인 실패'));
        return value;
    }

    function resume() {
        if (timer || loading || !current || document.hidden || main.style.display === 'none') return;
        var request = version;
        timer = setTimeout(async function () {
            timer = null;
            if (document.hidden || request !== version) return;
            var minute = await clock().catch(function () { return null; });
            if (request !== version) return;
            if (minute != null && minute !== now) {
                var changed = rows.some(function (row) {
                    return (row.post.minute <= minute) !== (row.post.minute <= now);
                });
                now = minute;
                if (changed) render(notice);
                else rows.forEach(function (row) {
                    if (row.time) row.time.textContent = timeLabel(row.post);
                });
            }
            resume();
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
        var request = version;
        loading = true;
        list.innerHTML = '';
        setStatus(ZoiPopText('팬들의 글을 불러오는 중…'));
        await api.refresh(entityId);
        if (request !== version) return;
        var id = api.currentId;
        if (current !== id) {
            now = null;
            main.scrollTop = 0;
        }
        current = id;
        rows = [];
        if (!id) {
            loading = false;
            setStatus(ZoiPopText('직업이 아이돌 연습생 이상이어야 볼 수 있습니다.'));
            return;
        }
        var store = wf.state.community || (wf.state.community = {});
        var groups = store[id] || [];
        rows = flatten(groups);
        var step = ZoiPopText('게임 시간 확인');
        try {
            var minute = await clock();
            if (request !== version) return;
            now = minute;
            render();
            step = ZoiPopText('버블리 조회');
            var data = await readFeeds(id);
            step = ZoiPopText('팬 반응 생성');
            var next = await merge(groups, data, minute, request);
            if (request !== version || id !== api.currentId) return;
            step = ZoiPopText('팬 게시글 저장');
            store[id] = next;
            if (encodeURIComponent(JSON.stringify(wf.state)).replace(/%../g, '.').length > 990000) {
                store[id] = groups;
                render(ZoiPopText('저장 공간이 부족해 새 글을 저장하지 못했어요.'));
                return;
            }
            rows = flatten(next);
            step = ZoiPopText('팬 게시글 표시');
            render();
        } catch (error) {
            if (request === version) {
                var reason = api.errorText(error);
                console.warn('[ZoiPop] 팬 커뮤 ' + step + ' 실패', reason);
                render(step + ZoiPopText(' 실패 · ') + reason.slice(0, 150));
            }
        } finally {
            if (request === version) {
                loading = false;
                resume();
            }
        }
    }

    var restore = window._onStateLoaded;
    window._onStateLoaded = function (state) {
        stop();
        current = now = null;
        rows = [];
        list.innerHTML = '';
        if (restore) restore(state);
        if (main.style.display !== 'none') refresh();
    };
    return { refresh: refresh, resume: resume, stop: stop };
};
