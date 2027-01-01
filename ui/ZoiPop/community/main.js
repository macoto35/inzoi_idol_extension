window.mountZoiPopCommunity = function (main, api, setCommunityFanDetail, setCommunityLoading) {
    'use strict';

    main.innerHTML = '<div class="community-feed-controls" style="display:none">' +
    '<div class="community-heading">' +
        '<h2 class="community-title">' + ZoiPopText('팬 커뮤') + '</h2>' +
        '<div class="timeline-buttons">' +
            '<span class="timeline-indicator" role="status">AI OFF</span>' +
            '<button type="button" class="timeline-settings community-ai-action" aria-expanded="false" aria-controls="community-ai-panel">' + ZoiPopText('AI 설정') + '</button>' +
            '<button type="button" class="community-storage-toggle community-ai-action" aria-expanded="false" aria-controls="community-storage-panel">' + ZoiPopText('저장 관리') + '</button>' +
        '</div>' +
    '</div>' +
    '<div class="community-filters" style="display:none">' +
        '<div class="community-views" role="group" aria-label="' + ZoiPopText('게시글 보기') + '"></div>' +
        '<div class="community-members" role="group" aria-label="' + ZoiPopText('멤버별 게시글') + '"></div>' +
    '</div>' +
    '<div class="community-controls">' +
        '<div class="timeline-queue">' +
            '<div class="timeline-queue-actions">' +
                '<button type="button" class="timeline-retry community-ai-action" aria-describedby="timeline-retry-reason" disabled>' + ZoiPopText('생성 / 재시도') + '</button>' +
                '<span class="timeline-count">' + ZoiPopText('대기 중인 소식 {count}건').replace('{count}', '0') + '</span>' +
            '</div>' +
            '<p>' + ZoiPopText('새 소식은 대기열에 쌓입니다. 생성 / 재시도를 누르면 그때 대기 중인 소식의 AI 반응을 생성합니다.') + '</p>' +
            '<div id="timeline-retry-reason" role="status" style="display:none"></div>' +
            '<ul class="timeline-queue-items" hidden></ul>' +
        '</div>' +
        '<div id="community-ai-panel" class="timeline-options" style="display:none">' +
            '<label class="timeline-policy">' +
                '<span>1. ' + ZoiPopText('일일 생성 요청 한도 설정 (최대 100)') + ':</span>' +
                '<input class="timeline-limit" type="text" inputmode="numeric" value="10" disabled>' +
            '</label>' +
            '<div class="local-connection">' +
                '<span aria-hidden="true">2.</span>' +
                '<label class="local-code-field">' +
                    '<input class="local-code" type="password" autocomplete="off" aria-label="' + ZoiPopText('로컬 연결 코드') + '" aria-describedby="local-code-hint">' +
                    '<span id="local-code-hint" class="local-code-hint">' + ZoiPopText('connection code 넣고 연결 버튼 누르기') + '</span>' +
                '</label>' +
                '<button type="button" class="local-connect community-ai-action">' + ZoiPopText('연결') + '</button>' +
            '</div>' +
            '<div class="timeline-consent" style="display:none">' +
                '<span id="timeline-enable-label">3. ' + ZoiPopText('새 소식에 AI 켜기') + ':</span>' +
                '<button type="button" class="timeline-enable community-ai-action" aria-describedby="timeline-enable-label">' + ZoiPopText('시작') + '</button>' +
            '</div>' +
            '<p>' + ZoiPopText('AI를 켜면 버블리 기본 반응은 생성 실패 또는 취소 시에만 표시됩니다.') + '</p>' +
            '<p>' + ZoiPopText('생성 / 재시도를 누를 때만 대기 중인 버블리 글과 공개 활동·굿즈 소식, 공개 활동명과 팀 정보, 가상 팬 정보, 이전 공개 소식 요약을 Codex에 보냅니다. 팬덤명과 포지션은 설정된 값만 보냅니다. 구독 사용량이 소모됩니다.') + '</p>' +
            '<div class="timeline-opt-out" style="display:none">' +
                '<p id="timeline-disable-warning">' + ZoiPopText('AI를 끄면 이 팀의 생성 대기열이 삭제됩니다.') + '</p>' +
                '<button type="button" class="timeline-disable community-ai-action" aria-describedby="timeline-disable-warning">' + ZoiPopText('AI 끄기') + '</button>' +
            '</div>' +
        '</div>' +
        '<section id="community-storage-panel" class="community-storage" style="display:none">' +
            '<dl class="storage-measurements">' +
                '<dt>' + ZoiPopText('ZoiPop 전체 저장') + '</dt><dd class="storage-total"></dd>' +
                '<dt>' + ZoiPopText('팬 커뮤 저장') + '</dt><dd class="storage-used"></dd>' +
            '</dl>' +
            '<div class="storage-meter" aria-hidden="true"><div class="storage-fill"></div></div>' +
            '<div class="storage-actions">' +
                '<button type="button" class="storage-clean community-ai-action">' + ZoiPopText('오래된 기록 정리') + '</button>' +
                '<button type="button" class="storage-reset community-ai-action">' + ZoiPopText('팬 커뮤 기록 초기화') + '</button>' +
            '</div>' +
            '<div class="storage-status" role="status"></div>' +
        '</section>' +
    '</div>' +
    '<div class="connection-status" role="status"></div>' +
    '<div class="timeline-status" role="status"></div>' +
    '<button type="button" class="ai-usage community-ai-action"></button>' +
    '<div class="usage-detail" style="display:none"></div>' +
    '</div>' +
    '<section class="fan-detail" style="display:none">' +
        '<h2 class="community-title fan-detail-title">' + ZoiPopText('특정 팬 게시물 조회') + '</h2>' +
        '<div class="fan-detail-header">' +
            '<div>' +
                '<h3 class="fan-detail-name" tabindex="-1"></h3>' +
                '<div class="fan-detail-handle"></div>' +
            '</div>' +
            '<button type="button" class="community-filter fan-profile-toggle" aria-expanded="false" aria-controls="community-fan-profile" style="display:none">' +
                ZoiPopText('팬 프로필') + '</button>' +
        '</div>' +
        '<div class="fan-profile" id="community-fan-profile" style="display:none"></div>' +
    '</section>' +
    '<div class="community-status" role="status"></div>' +
    '<div class="community-list"></div>' +
    '<button type="button" class="community-more community-filter" aria-controls="community-post-list" style="display:none">' +
        ZoiPopText('게시글 더 보기') + '</button>';
    var timeline, nextScan = 0;
    var status = main.querySelector('.community-status');
    var teamNotice = ZoiPopText('아이돌 팀에 소속되어 있어야 볼 수 있습니다.');
    var list = main.querySelector('.community-list');
    var version = 0;
    var timer, polling, selectedId, current, loading, notice;
    var rows = [];
    var renderedPosts = new WeakMap();
    var recoveredStandards = new WeakMap();
    var now;
    var LIMIT = 50;
    var feedLimit = LIMIT;
    var storageTools = window.ZoiPopCommunityStorage;
    var eventTools = window.ZoiPopCommunityEvents;
    var nextEventScan = 0, eventGroups;
    var feedControls = main.querySelector('.community-feed-controls');
    var filters = main.querySelector('.community-filters');
    var memberButtons = main.querySelector('.community-members');
    var viewButtons = main.querySelector('.community-views');
    var detail = main.querySelector('.fan-detail');
    var detailName = detail.querySelector('.fan-detail-name');
    var detailHandle = detail.querySelector('.fan-detail-handle');
    var profileToggle = detail.querySelector('.fan-profile-toggle');
    var profilePanel = detail.querySelector('.fan-profile');
    var morePosts = main.querySelector('.community-more');
    var feedView = 'recent';
    var memberFilter = null;
    var profile, viewScope, memberSignature;
    var views = { recent: '최신순', popular: '인기글', liked: '내가 좋아요한 글' };
    var queuePanel = main.querySelector('.timeline-queue');
    var settingsPanel = main.querySelector('.timeline-options');
    var storagePanel = main.querySelector('.community-storage');
    var settingsButton = main.querySelector('.timeline-settings');
    var storageButton = main.querySelector('.community-storage-toggle');
    var storageSelection = 0;
    var generationLoading = null;
    var pendingOperations = new Set();

    function updateLoading() {
        setCommunityLoading(generationLoading || pendingOperations.values().next().value || null);
    }

    function setGenerationLoading(details) {
        generationLoading = details;
        updateLoading();
    }

    function beginOperationLoading(message) {
        var details = { message: ZoiPopText(message) };
        pendingOperations.add(details);
        updateLoading();
        return function () {
            if (pendingOperations.delete(details)) updateLoading();
        };
    }

    var storage = storageTools.mount(main, api, {
        showPanel: function (show) { showControls(show ? 'storage' : 'queue'); },
        beginOperationLoading: beginOperationLoading,
        clock: clock,
        context: function () {
            var team = api.activeTeam;
            return [version, storageSelection, api.currentId, storageTools.teamKey(team), team && team.ids.join(',')].join('|');
        },
        busy: function () { return loading || (timeline && timeline.busy()); },
        redraw: function () {
            if (current && current === api.currentId) {
                rows = viewRows(current);
                render(notice);
            }
        }
    });
    var onTeamDisbanded = api.onTeamDisbanded;
    api.onTeamDisbanded = function (team) {
        if (onTeamDisbanded) onTeamDisbanded(team);
        try { storageTools.recordDisband(team); }
        catch (error) { console.warn('[ZoiPop] Could not record team disbandment for community cleanup', error); }
    };

    function setStatus(message) {
        status.textContent = message;
        status.style.display = message ? 'block' : 'none';
    }

    function showControls(page) {
        queuePanel.style.display = page === 'queue' ? 'block' : 'none';
        settingsPanel.style.display = page === 'settings' ? 'block' : 'none';
        storagePanel.style.display = page === 'storage' ? 'block' : 'none';
        settingsButton.setAttribute('aria-expanded', String(page === 'settings'));
        storageButton.setAttribute('aria-expanded', String(page === 'storage'));
    }

    function members(id, team) {
        return (team ? team.ids.concat(id) : [id]).filter(function (value, i, all) {
            return value > 0 && all.indexOf(value) === i;
        });
    }

    function scope(id, team) {
        var roster = members(id, team).sort(function (a, b) { return a - b; });
        return (storageTools.teamKey(team) || 'solo_' + id) + '|' + roster.join(',');
    }

    function resetView() {
        memberFilter = null;
        feedView = 'recent';
        feedLimit = LIMIT;
        profile = null;
        showFanDetail(false);
        notice = '';
        memberSignature = null;
        renderedPosts = new WeakMap();
    }

    function buttonIn(parent, name, value, onSelect) {
        var button = add(parent, 'button', 'community-filter', name);
        button.type = 'button';
        button.setAttribute('data-value', value);
        button.setAttribute('aria-controls', 'community-post-list');
        button.addEventListener('click', onSelect);
        return button;
    }

    function selectView(view, member) {
        feedView = view;
        memberFilter = member;
        feedLimit = LIMIT;
        if (loading && now == null) updateFilters();
        else render(notice);
    }

    list.id = 'community-post-list';
    Object.keys(views).forEach(function (view) {
        buttonIn(viewButtons, ZoiPopText(views[view]), view, function () { selectView(view, memberFilter); });
    });
    morePosts.addEventListener('click', function () {
        var previous = profile ? profile.limit : feedLimit;
        if (profile) profile.limit += LIMIT;
        else feedLimit += LIMIT;
        render(notice);
        var firstNew = list.children[previous];
        if (firstNew) {
            firstNew.tabIndex = -1;
            firstNew.focus();
        }
    });

    function updateFilters() {
        var visible = !!current && !profile;
        filters.style.display = visible ? 'flex' : 'none';
        if (!visible) return;
        var team = api.activeTeam;
        var ids = members(current, team);
        var names = team && team.memberNames || {};
        var labels = ids.map(function (id, i) { return names[id] || ZoiPopText('멤버') + (i + 1); });
        var signature = JSON.stringify([ids, labels]);
        if (memberSignature !== signature) {
            memberSignature = signature;
            memberButtons.textContent = '';
            buttonIn(memberButtons, ZoiPopText('팀 전체'), '', function () { selectView(feedView, null); });
            ids.forEach(function (id, i) {
                buttonIn(memberButtons, labels[i], String(id), function () { selectView(feedView, id); });
            });
        }
        memberButtons.querySelectorAll('button').forEach(function (button) {
            button.setAttribute('aria-pressed', String(button.getAttribute('data-value') ===
                (memberFilter === null ? '' : String(memberFilter))));
        });
        viewButtons.querySelectorAll('button').forEach(function (button) {
            button.setAttribute('aria-pressed', String(button.getAttribute('data-value') === feedView));
        });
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
        var state = wf.state;
        var selection = storageSelection;
        var teamScope = scope(owner, api.activeTeam);
        function sameScope() {
            return wf.state === state && storageSelection === selection && owner === api.currentId &&
                teamScope === scope(owner, api.activeTeam);
        }
        var result = reading.then(function () {
            if (!sameScope()) throw new Error('Selection changed');
            return fetchFeeds(id, owner, sameScope);
        });
        reading = result.catch(function () {});
        return result;
    }

    async function fetchFeeds(id, owner, sameScope) {
        var fame = await api.cli('entity.reflect', { entity_id: id, component: 'FB2FameComponent' })
            .catch(function () { return {}; });
        fame = fame || {};
        if (!sameScope()) throw new Error('Selection changed');
        var feeds = field(fame, 'MyFeeds');
        if (!Array.isArray(feeds) || (!feeds.length && id !== owner) || (feeds.length && !feeds.some(function (feed) { return field(feed, 'Id') > 0; }))) {
            if (api.currentId !== owner) throw new Error('Selection changed');
            var token = 'community_' + owner + '_' + Date.now() + '_' + id;
            var reply = await api.sendCommunityRequest(token, 2200);
            if (!reply) {
                if (!sameScope()) throw new Error('Selection changed');
                token = 'communitycache_' + owner + '_' + Date.now() + '_' + id;
                reply = await api.sendCommunityRequest(token, 2400);
            }
            if (!sameScope()) throw new Error('Selection changed');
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

    async function merge(existing, data, minute, request, author, eligible) {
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
        var pendingSources = timeline ? new Set(timeline.scanCandidates(author, eligible)) : new Set();
        var candidates = eligible.filter(function (feed, index) { return index < regularCount || pendingSources.has(feed); });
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
            if (team) feed.standardGroup.team = storageTools.teamKey(team);
            groups.push(feed.standardGroup);
        }
        // Count delayed posts too. Store the original quote only once per source.
        var all = flatten(groups);
        var published = all.filter(function (row) { return row.post.minute <= minute; });
        var pending = all.filter(function (row) { return row.post.minute > minute; }).reverse();
        // A burst of posts must not crowd every visible reaction out of the timeline.
        var visible = Math.min(published.length, regularCount, candidates.length);
        var older = published.slice(visible);
        var liked = older.filter(function (row) { return row.post.liked; });
        var kept = published.slice(0, visible).concat(liked, pending, older.filter(function (row) {
            return !row.post.liked;
        })).slice(0, LIMIT)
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

    function identity(post) {
        if (post.fanTeam && post.fanId) return JSON.stringify([post.fanTeam, post.fanId]);
        return post.handle && JSON.stringify([post.handle, post.name]);
    }

    function postDisplay(post) {
        return window.ZoiPopFandom ? window.ZoiPopFandom.display(post, wf.state.fandom) : post;
    }

    function focusPost(post) {
        var cached = renderedPosts.get(post);
        if (!cached || cached.card.parentNode !== list) return false;
        cached.card.tabIndex = -1;
        cached.card.focus();
        cached.card.scrollIntoView({ block: 'nearest' });
        return true;
    }

    function showFanDetail(open) {
        open = !!current && open;
        feedControls.style.display = current && !open ? '' : 'none';
        detail.style.display = open ? '' : 'none';
        setCommunityFanDetail(open);
    }

    profileToggle.addEventListener('click', function () {
        if (!profile) return;
        profile.expanded = !profile.expanded;
        render(notice);
    });

    function renderFanProfile(visible, history) {
        showFanDetail(!!profile);
        if (!profile) return;
        var panel = profilePanel;
        var expanded = !!history.length && profile.expanded;
        profileToggle.style.display = history.length ? '' : 'none';
        profileToggle.setAttribute('aria-expanded', String(expanded));
        panel.style.display = expanded ? '' : 'none';
        if (!history.length) {
            var opener = postDisplay(profile.opener);
            detailName.textContent = opener.name || ZoiPopText('팬 프로필');
            detailHandle.textContent = opener.handle || '';
            return;
        }
        var row = history.find(function (item) { return item.post === profile.selected; }) || history[0];
        var post = row.post, display = postDisplay(post);
        detailName.textContent = display.name;
        detailHandle.textContent = display.handle || '';
        if (!expanded) return;
        panel.textContent = '';
        add(panel, 'div', '', ZoiPopText('저장된 공개 게시글 ') + history.length);
        if (post.fanSnapshot) {
            add(panel, 'strong', 'fan-memory-heading', ZoiPopText('선택한 게시글 작성 당시'));
            add(panel, 'div', '', displayText(post.fanSnapshot));
        } else if (display.fan) {
            add(panel, 'div', '', displayText(display.fan));
        }
        var fandom = window.ZoiPopFandom;
        var info = fandom && fandom.profile(wf.state.fandom, post.fanTeam, post.fanId, now);
        if (!info) return;
        var en = ZoiPopI18n.isEnglish;
        var status = info.joined ? (en ? 'Active fan' : '활동 중') : (en ? 'Inactive fan' : '이탈 상태');
        add(panel, 'strong', 'fan-memory-heading', ZoiPopText('현재 팬 정보'));
        if (info.fan.voice) add(panel, 'div', '', displayText(info.fan.voice));
        var names = api.activeTeam && api.activeTeam.memberNames || {};
        var bias = names[info.fan.bias];
        add(panel, 'div', 'fan-profile-current', fandom.traitLabel(info.trait) + ' · ' + status + ' · ' +
            (en ? 'Current loyalty ' : '현재 충성도 ') + info.loyalty +
            (bias ? ' · ' + ZoiPopText('현재 최애 ') + bias : ''));
        var day = Math.floor(now / 1440);
        function sourceKey(author, source, event) {
            return JSON.stringify([event ? 'event' : author, source]);
        }
        var publicSources = new Set(visible.map(function (item) { return item.source; }));
        var hiddenSources = new Set(rows.filter(function (item) { return !publicSources.has(item.source); })
            .map(function (item) { return sourceKey(item.member, item.source.id, item.source.subtype); }));
        var activityLabels = { join: '입덕', return: '재입덕', leave: '이탈', switch: '최애 변경' };
        var activity = info.activity.filter(function (entry) {
            return entry.day <= day && activityLabels[entry.type] &&
                !hiddenSources.has(sourceKey(entry.author, entry.source, entry.event));
        }).slice(-5).reverse();
        if (activity.length) {
            add(panel, 'strong', 'fan-memory-heading', ZoiPopText('팬 활동 이력'));
            activity.forEach(function (entry) {
                var when = en ? 'Game day ' + entry.day : '게임 ' + entry.day + '일';
                add(panel, 'div', 'fan-memory-entry', when + ' · ' + ZoiPopText(activityLabels[entry.type]));
            });
        }
        function memories(title, entries) {
            entries = entries.filter(function (entry) {
                return entry.day <= day && !hiddenSources.has(sourceKey(entry.author, entry.source, entry.event));
            });
            if (!entries.length) return;
            add(panel, 'strong', 'fan-memory-heading', title);
            entries.forEach(function (entry) {
                var label = (en ? 'Game day ' + entry.day : '게임 ' + entry.day + '일') + ' · ' +
                    entry.member + ' · ' + displayText(entry.summary);
                var target = visible.find(function (row) {
                    return sourceKey(row.member, row.source.id, row.source.subtype) ===
                        sourceKey(entry.author, entry.source, entry.event);
                });
                if (!target) {
                    add(panel, 'div', 'fan-memory-entry', label);
                    return;
                }
                var button = add(panel, 'button', 'fan-memory-entry fan-memory-link', label);
                button.type = 'button';
                button.addEventListener('click', function () {
                    profile = null;
                    feedView = 'recent';
                    memberFilter = null;
                    var index = rows.filter(function (row) { return isPublished(row.post); }).indexOf(target);
                    feedLimit = Math.max(LIMIT, index + 1);
                    render(notice);
                    focusPost(target.post);
                });
            });
        }
        memories(en ? 'Recent posts' : '최근 글 기억', info.recent);
        memories(en ? 'Milestones' : '주요 사건 기억', info.important);
        if (info.relations.length) {
            add(panel, 'strong', 'fan-memory-heading', en ? 'Fan connections' : '팬 사이 교류');
            info.relations.slice(0, 3).forEach(function (relation) {
                var count = en
                    ? relation.count + (relation.count === 1 ? ' reply' : ' replies')
                    : '답글 ' + relation.count + '회';
                add(panel, 'div', 'fan-memory-entry', (relation.name || relation.id) + ' · ' + count);
            });
        }
    }

    function back() {
        if (!current || !profile) return false;
        var previous = profile.opener;
        var top = profile.top;
        profile = null;
        render(notice);
        var cached = renderedPosts.get(previous);
        var name = cached && cached.card.parentNode === list && cached.card.querySelector('button.post-name');
        var target = name || viewButtons.querySelector('[aria-pressed="true"]');
        if (target) target.focus();
        main.scrollTop = top;
        return true;
    }

    function openFanProfile(post, fanKey) {
        if (profile && profile.key === fanKey) {
            profile.selected = post;
            profile.expanded = true;
        } else {
            profile = { key: fanKey, opener: post, selected: post, top: main.scrollTop, limit: LIMIT, expanded: false };
        }
        render(notice);
        detailName.focus();
        main.scrollTop = 0;
    }

    function likeCount(post) {
        return (Number(post.likes) || 0) + (post.liked ? 1 : 0);
    }

    function renderPost(row, display, parent) {
        var post = row.post;
        var source = row.source;
        var card = document.createElement('article');
        card.className = 'fan-post';
        var header = add(card, 'div', 'post-header', '');
        var fanKey = identity(post);
        var name = add(header, fanKey ? 'button' : 'span', 'post-name', display.name);
        if (fanKey) {
            name.type = 'button';
            name.addEventListener('click', function () {
                openFanProfile(post, fanKey);
            });
        }
        if (post.ai) add(header, 'span', 'post-ai', 'AI');
        add(header, 'span', 'post-handle', display.handle);
        row.time = add(header, 'span', 'post-time', timeLabel(post));
        if (display.replyTo) {
            add(card, 'div', 'fan-reply', '↳ ' + display.replyTo + (parent ? '  “' + displayText(parent.text) + '”' : ''));
        }
        add(card, 'div', 'post-body', displayText(post.text));
        var quote = add(card, 'div', 'post-quote', '');
        add(quote, 'div', 'quote-title', (row.author ? row.author + ' · ' : '') +
            (source.sourceLabel || ZoiPopText('버블리')) + (source.photo ? ZoiPopText('  ·  사진 첨부') : ''));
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
            likeLabel.textContent = label + ' ' + likeCount(post);
            like.setAttribute('aria-label', label);
        }
        like.addEventListener('click', function () {
            if (post.liked) delete post.liked;
            else post.liked = true;
            if (row.eventSlot === 0 && source.standardPosts) {
                var counterpart = post === source.standardPosts[0] ? source.posts[0] : source.standardPosts[0];
                if (post.liked) counterpart.liked = true;
                else delete counterpart.liked;
            }
            update();
            if (!profile && feedView !== 'recent') {
                render(notice);
                if (card.parentNode !== list) viewButtons.querySelector('[aria-pressed="true"]').focus();
            }
        });
        update();
        row.updateLike = update;
        return card;
    }

    function isPublished(post) {
        return now != null && post.minute <= now;
    }

    function render(message) {
        notice = message;
        var top = main.scrollTop;
        var nextNode = list.firstChild;
        var visible = rows.filter(function (row) { return isPublished(row.post); });
        var selected;
        if (profile) {
            selected = visible.filter(function (row) { return identity(row.post) === profile.key; });
        } else {
            selected = visible.filter(function (row) {
                return (memberFilter === null || row.memberIds.indexOf(memberFilter) >= 0) &&
                    (feedView !== 'liked' || row.post.liked);
            });
            if (feedView === 'popular') selected.sort(function (a, b) {
                return likeCount(b.post) - likeCount(a.post) || recentFirst(a, b);
            });
        }
        updateFilters();
        renderFanProfile(visible, selected);
        var pageLimit = profile ? profile.limit : feedLimit;
        morePosts.style.display = selected.length > pageLimit ? '' : 'none';
        selected.slice(0, pageLimit).forEach(function (row) {
            var post = row.post;
            var display = postDisplay(post);
            var parent = display.replyTo && (row.sourcePosts || row.source.posts).find(function (item) {
                if (!isPublished(item)) return false;
                if (post.fanReplyId) return item.fanTeam === post.fanTeam && item.fanId === post.fanReplyId;
                return postDisplay(item).handle === display.replyTo;
            });
            var signature = JSON.stringify([display.name, display.handle, post.text, post.ai,
                display.replyTo, parent && parent.text, identity(post), row.author, row.source.sourceLabel,
                row.source.quote, row.source.photo, post.replies, post.shares]);
            var cached = renderedPosts.get(post);
            if (!cached || cached.signature !== signature) {
                if (cached && cached.card.parentNode === list) {
                    if (cached.card === nextNode) nextNode = nextNode.nextSibling;
                    list.removeChild(cached.card);
                }
                cached = { card: renderPost(row, display, parent), time: row.time, updateLike: row.updateLike, signature: signature };
                renderedPosts.set(post, cached);
            }
            row.time = cached.time;
            row.time.textContent = timeLabel(post);
            cached.updateLike();
            if (cached.card === nextNode) nextNode = nextNode.nextSibling;
            else list.insertBefore(cached.card, nextNode);
        });
        while (nextNode) {
            var unused = nextNode;
            nextNode = nextNode.nextSibling;
            list.removeChild(unused);
        }
        var empty = profile ? '이 팬이 작성한 공개 게시글이 없어요.' :
            feedView === 'liked' ? '좋아요한 게시글이 없어요.' :
            memberFilter !== null || feedView === 'popular' ? '표시할 게시글이 없어요.' :
            '버블리에 소식을 올리면 여기에 팬들의 반응이 모여요.';
        var hasPending = !profile && timeline && timeline.hasQueued();
        setStatus(message || (list.firstChild || hasPending || loading ? '' : ZoiPopText(empty)));
        main.scrollTop = top;
        storage.update();
    }

    async function clock() {
        var time = await api.cli('environment.get_time');
        var value = time.day * 1440 + time.hour * 60 + Number(time.minute);
        if (!Number.isSafeInteger(value)) throw new Error(ZoiPopText('게임 시간 확인 실패'));
        return value;
    }

    function standardPosts(group, idol, partners) {
        if (group.standardPosts) return group.standardPosts;
        var posts = group.posts.filter(function (post) { return !post.ai; });
        if (posts.length || !group.posts.length) return posts;
        var recovered = recoveredStandards.get(group.posts);
        if (!recovered) {
            // Older saves replaced the original reactions. Recreate them from the saved public quote.
            var quote = group.quote || '';
            var source = { id: String(group.id), body: quote, context: quote, description: quote, activity: '', tags: [],
                photo: group.photo, likes: 0, minute: Math.min.apply(null, group.posts.map(function (post) { return post.minute; })),
                famous: group.fame >= 300, unpopular: group.reputation <= -36 };
            source.topic = window.ZoiPopTopics.classify(source);
            recovered = window.ZoiPopReactions(source, 0, [], idol, partners);
            recoveredStandards.set(group.posts, recovered);
        }
        group.standardPosts = recovered;
        if (!storageTools.fits()) delete group.standardPosts;
        return recovered;
    }

    function viewRows(id) {
        var team = api.activeTeam;
        var teamKey = storageTools.teamKey(team);
        var names = team && team.memberNames || {};
        var ids = members(id, team);
        var ai = timeline && timeline.enabled(id);
        var result = [];
        eventGroups = eventTools && storageTools.eventsFor(team).groups;
        function memberName(author) {
            return names[author] || ZoiPopText('멤버') + (ids.indexOf(author) + 1);
        }
        ids.forEach(function (author) {
            var groups = ((wf.state.community || {})[author] || []).filter(function (group) {
                return !group.team || group.team === teamKey;
            });
            var partners = ids.filter(function (id) { return id !== author && names[id]; })
                .map(function (id) { return names[id]; });
            groups.forEach(function (group) {
                var posts = ai ? group.posts.filter(function (post) { return post.ai; }) :
                    standardPosts(group, names[author] || ZoiPopText('최애'), partners);
                if (ai && !posts.length && timeline.showsFallback(author, group.id)) {
                    posts = standardPosts(group, names[author] || ZoiPopText('최애'), partners);
                }
                posts.forEach(function (post) {
                    if (post.fanTeam && post.fanTeam !== (teamKey || 'solo_' + author)) return;
                    var row = { source: group, sourcePosts: posts, post: post, member: author, memberIds: [author] };
                    if (ids.length > 1) row.author = memberName(author);
                    result.push(row);
                });
            });
        });
        if (eventTools) eventTools.rows(team, ids, ai).forEach(function (row) {
            if (ids.length > 1) {
                row.author = row.memberIds.length > 1 ? team.teamName : memberName(row.member);
            }
            result.push(row);
        });
        return result.sort(recentFirst);
    }

    function recentFirst(a, b) {
        return b.post.minute - a.post.minute || b.source.ticks - a.source.ticks;
    }

    function scopeGuard(request, id, team) {
        var teamScope = scope(id, team);
        var state = wf.state;
        return function () {
            return request === version && id === api.currentId && wf.state === state &&
                teamScope === scope(id, api.activeTeam);
        };
    }

    async function observeEvents(request, id, minute) {
        var team = api.activeTeam;
        if (!eventTools || !team) return false;
        nextEventScan = Date.now() + 15000;
        try {
            var added = await eventTools.observe(api, team, id, minute, scopeGuard(request, id, team));
            if (timeline) timeline.updateQueue();
            return added;
        } catch (error) {
            console.warn('[ZoiPop] Community event refresh failed', api.errorText(error));
            return false;
        }
    }

    async function baselineEvents(id, feeds, isCurrent) {
        var team = api.activeTeam;
        if (!eventTools || !team) return null;
        var validScope = scopeGuard(version, id, team);
        function valid() { return validScope() && isCurrent(); }
        var minute = await clock().catch(function () { throw { code: 'game_clock' }; });
        if (!valid()) return null;
        await eventTools.observe(api, team, id, minute, valid);
        if (!valid()) return null;
        feeds.forEach(function (entry) { eventTools.observeFeeds(team, entry.author, entry.feeds, minute); });
        return minute;
    }

    async function scan(request, id, minute, background, incremental) {
        var pref = timeline && timeline.setting();
        nextScan = Date.now() + (pref ? 15000 : 30000);
        var team = api.activeTeam;
        var ids = members(id, team);
        var valid = scopeGuard(request, id, team);
        var store = wf.state.community || (wf.state.community = {});
        var archive = wf.state.communityStorage;
        var entries = [], observations = [], failed = false;
        function stale() {
            return !valid() || store !== wf.state.community ||
                archive !== wf.state.communityStorage || (timeline && pref !== timeline.setting());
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
            if (eventTools && team) observations.push({ author: author, feeds: data.feeds });
            var groups = store[author] || [];
            if (incremental && (!data.feeds.length || (groups.some(function (g) { return g.id === data.feeds[0].id; }) &&
                !(timeline && timeline.needsScan(author, data.feeds[0]))))) continue;
            var last = pref && pref.cursors && pref.cursors[author];
            var eligible = data.feeds.filter(function (feed) {
                return !storageTools.suppresses(archive, author, feed) || (last && timeline.needsScan(author, feed));
            });
            // A member without a consent cursor must be baselined against the real mailbox.
            var next = await merge(groups, data, minute, request, author, eligible);
            entries.push({ id: author, feeds: last ? eligible : data.feeds, before: groups, groups: next });
        }
        if (stale()) return;
        entries.forEach(function (entry) { store[entry.id] = entry.groups; });
        if (entries.length && !storageTools.fits()) {
            entries.forEach(function (entry) { store[entry.id] = entry.before; });
            throw new Error(ZoiPopText('저장 공간이 부족해 새 글을 저장하지 못했어요.'));
        }
        if (pref && entries.length) timeline.observe(entries, minute);
        var eventsAdded = false;
        observations.forEach(function (entry) {
            if (eventTools.observeFeeds(team, entry.author, entry.feeds, minute)) eventsAdded = true;
        });
        if (eventsAdded && timeline) timeline.updateQueue();
        if (!background && (!incremental || entries.length || eventsAdded)) {
            rows = viewRows(id);
            render(failed ? ZoiPopText('일부 멤버의 버블리를 읽지 못했어요.') : '');
        }
    }

    async function onAppOpen() {
        var id = api.currentId;
        var team = api.activeTeam;
        if (!id || !team) return;
        storageTools.markActive(team);
        if (timeline) timeline.bind(id);
        var request = ++version;
        var isCurrent = scopeGuard(request, id, team);
        try {
            var minute = await clock();
            if (!isCurrent()) return;
            await observeEvents(request, id, minute);
            if (isCurrent() && timeline && timeline.enabled(id)) await scan(request, id, minute, true);
        } catch (error) { console.warn('[ZoiPop] Team Bubbly refresh failed', api.errorText(error)); }
        finally { if (request === version && timeline) timeline.ready(); }
    }

    function resume() {
        if (timer || polling === version || loading || document.hidden || main.style.display === 'none') return;
        if (!api.activeTeam) {
            setStatus(teamNotice);
            return;
        }
        if (!current) {
            if (api.currentId) refresh();
            return;
        }
        var request = version;
        timer = setTimeout(async function () {
            timer = null;
            if (document.hidden || request !== version) return;
            polling = request;
            try {
                var minute = await clock().catch(function () { return null; });
                if (request !== version) return;
                if (minute != null && minute !== now) {
                    var previous = now;
                    var changed = rows.some(function (row) {
                        return (previous != null && row.post.minute <= previous) !== (row.post.minute <= minute);
                    });
                    now = minute;
                    if (changed || (profile && Math.floor(previous / 1440) !== Math.floor(now / 1440))) render(notice);
                    else rows.forEach(function (row) {
                        if (row.time) row.time.textContent = timeLabel(row.post);
                    });
                }
                if (minute != null && Date.now() >= nextEventScan) {
                    await observeEvents(request, current, minute);
                    if (request !== version) return;
                }
                if (eventTools && eventGroups !== storageTools.eventsFor(api.activeTeam).groups) {
                    if (timeline) timeline.updateQueue();
                    rows = viewRows(current);
                    render(notice);
                }
                if (minute != null && Date.now() >= nextScan) {
                    try { await scan(request, current, minute, false, true); }
                    catch (error) { console.warn('[ZoiPop] Bubbly refresh failed'); }
                }
            } finally {
                if (polling === request) polling = null;
                if (request === version) {
                    storage.update();
                    resume();
                }
            }
        }, 3000);
    }

    function stop() {
        version++;
        clearTimeout(timer);
        timer = null;
        loading = false;
        if (pendingOperations.size) {
            pendingOperations.clear();
            updateLoading();
        }
    }

    async function refresh(entityId) {
        stop();

        if (timeline) timeline.loading();
        var request = version;
        loading = true;
        selectedId = entityId || selectedId;
        current = null;
        showFanDetail(false);
        filters.style.display = 'none';
        list.style.display = morePosts.style.display = 'none';
        now = null;
        setStatus(ZoiPopText('팬들의 글을 불러오는 중…'));
        await api.refresh(entityId);
        if (request !== version) return;
        selectedId = api.displayedId;
        var id = api.currentId;
        var team = api.activeTeam;
        var newScope = scope(id, team);
        if (viewScope !== newScope || !team) {
            viewScope = newScope;
            resetView();
            list.textContent = '';
            main.scrollTop = 0;
        }
        rows = [];
        if (!team) {
            if (timeline) timeline.bind(null);
            loading = false;
            setStatus(teamNotice);
            return;
        }
        current = id;
        showFanDetail(!!profile);
        updateFilters();
        storageTools.markActive(team);
        if (timeline) timeline.bind(id);
        list.style.display = '';
        rows = viewRows(id);
        var step = ZoiPopText('게임 시간 확인');
        try {
            var minute = await clock();
            if (request !== version) return;
            now = minute;
            render();
            await observeEvents(request, id, minute);
            if (request !== version) return;
            if (eventTools && eventGroups !== storageTools.eventsFor(api.activeTeam).groups) {
                rows = viewRows(id);
                render();
            }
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
                render(notice);
                resume();
            }
        }
    }

    var restore = window._onStateLoaded;
    window._onStateLoaded = function (state) {
        stop();
        if (timeline) timeline.reset();
        storage.close();

        selectedId = current = now = null;
        viewScope = null;
        resetView();
        rows = [];
        filters.style.display = 'none';
        morePosts.style.display = 'none';
        list.innerHTML = '';
        if (window.ZoiPopFandom) window.ZoiPopFandom.migrate(state, storageTools.bytes);
        if (restore) restore(state);
        if (main.style.display !== 'none') refresh();
    };
    if (window.ZoiPopFandom) window.ZoiPopFandom.migrate(wf.state, storageTools.bytes);
    if (window.ZoiPopAI) {
        try {
            timeline = window.ZoiPopAI.mount(main, api, readFeeds, function () {
                if (!loading && current && current === api.currentId && main.style.display !== 'none') {
                    rows = viewRows(current);
                    render(notice);
                }
            }, storageTools.fits, function () { return now; }, function (show) {
                showControls(show ? 'settings' : 'queue');
            }, baselineEvents, setGenerationLoading, beginOperationLoading);
        } catch (error) { console.warn('[ZoiPop] AI timeline unavailable'); }
    }
    return { onAppOpen: onAppOpen, refresh: refresh, resume: resume, stop: stop, back: back,
        selectionChanged: function (id) {
            if (id && id !== (selectedId || api.displayedId)) {
                selectedId = id;
                storageSelection++;
                stop();
                current = now = null;
                profile = null;
                showFanDetail(false);
                rows = [];
                filters.style.display = 'none';
                list.style.display = morePosts.style.display = 'none';
                list.textContent = '';
                setStatus(ZoiPopText('팬들의 글을 불러오는 중…'));
            }
            if (timeline) timeline.selectionChanged(id);
        } };
};
