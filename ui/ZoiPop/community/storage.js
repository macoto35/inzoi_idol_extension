window.ZoiPopCommunityStorage = (function () {
    'use strict';

    var LIMIT = 990000;
    var HISTORY_DAYS = 14;
    var COMPONENTS = ['community', 'communityAI', 'fandom', 'communityStorage', 'communityEvents'];
    var EVENTS_PER_TEAM = 32;
    var EVENT_BUDGET = 65000;
    var QUEUE_LIMIT = 100;
    var eventTypes = {
        'stage-booked': '콘서트', performance: '콘서트',
        'goods-release': '굿즈', 'goods-purchase': '굿즈',
        debut: '데뷔', 'fan-meeting': '팬 미팅', 'awards-ceremony': '시상식', award: '수상'
    };
    var eventRevision = 0;

    function bytes(value) {
        return encodeURIComponent(JSON.stringify(value)).replace(/%[0-9a-f]{2}/gi, '.').length;
    }

    function fits() {
        return bytes(wf.state) <= LIMIT;
    }

    function teamKey(team) {
        return team ? 'team_' + team.careerId + '_' + team.teamId : null;
    }

    function compare(a, b) {
        var ticks = (Number(a.ticks) || 0) - (Number(b.ticks) || 0);
        if (ticks) return ticks;
        var first = String(a.id).replace(/^0+(?=\d)/, ''), second = String(b.id).replace(/^0+(?=\d)/, '');
        return first.length - second.length || (first === second ? 0 : first > second ? 1 : -1);
    }

    function suppresses(archive, author, feed) {
        var cutoff = archive && archive.cutoffs && archive.cutoffs[author];
        return cutoff && compare(feed, cutoff) <= 0;
    }

    function eventsFor(team) {
        var key = teamKey(team);
        var store = wf.state.communityEvents;
        var entry = key && store && store[key];
        return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
    }

    function fillEventQueue(key) {
        var state = wf.state;
        var pref = (state.communityAI || {})[key];
        var entry = (state.communityEvents || {})[key];
        if (!pref || pref.enabled === false || !entry || !Array.isArray(entry.groups)) return;
        var queue = pref.queue || (pref.queue = []);
        var known = new Set(queue.filter(function (item) { return item.event; })
            .map(function (item) { return item.id; }));
        var waiting = entry.groups.filter(function (group) { return group.pendingAI && !known.has(group.id); })
            .sort(function (a, b) { return a.posts[0].minute - b.posts[0].minute; });
        for (var i = 0; i < waiting.length && queue.length < QUEUE_LIMIT; i++) {
            queue.push({ event: waiting[i].subtype, id: waiting[i].id, fallback: false });
            if (!fits()) {
                queue.pop();
                break;
            }
        }
    }

    function clearEventQueue(team) {
        var groups = eventsFor(team).groups || [];
        groups.forEach(function (group) { delete group.pendingAI; });
    }

    function hasLikes(group) {
        return group.posts.some(function (post) { return post && post.liked; }) ||
            (group.standardPosts || []).some(function (post) { return post && post.liked; });
    }

    function saveEvents(team, minute, changes, groups) {
        var key = teamKey(team);
        if (!/^team_\d+_\d+$/.test(key)) return false;
        var state = wf.state;
        var prior = state.communityEvents;
        var entry = eventsFor(team);
        var pref = (state.communityAI || {})[key];
        var old = Array.isArray(entry.groups) ? entry.groups.filter(function (group) {
            return group && Array.isArray(group.posts) && group.posts[0] && Number.isSafeInteger(group.posts[0].minute);
        }) : [];
        var ids = new Set(old.map(function (group) { return group.id; }));
        var incoming = groups.filter(function (group) {
            if (ids.has(group.id)) return false;
            ids.add(group.id);
            if (pref && pref.enabled !== false && eventTypes[group.subtype] &&
                (!Number.isSafeInteger(pref.eventSince) || group.posts[0].minute >= pref.eventSince)) {
                group.pendingAI = true;
            }
            return true;
        });
        if (!incoming.length && Object.keys(changes).every(function (field) {
            return JSON.stringify(changes[field]) === JSON.stringify(entry[field]);
        })) return false;
        var next = Object.assign({}, prior);
        var sorted = incoming.concat(old).sort(function (a, b) {
            return Number(hasLikes(b)) - Number(hasLikes(a)) || b.posts[0].minute - a.posts[0].minute;
        });
        next[key] = Object.assign({}, entry, changes, {
            minute: minute,
            groups: sorted.filter(function (group, index) {
                return index < EVENTS_PER_TEAM || group.pendingAI || hasLikes(group);
            })
        });
        var baseSize = bytes(Object.assign({}, state, { communityEvents: {} })) - 2;
        var available = Math.min(EVENT_BUDGET, LIMIT - baseSize);
        function exceedsLimit() { return bytes(next) > available; }
        if (exceedsLimit()) {
            var removable = [];
            Object.keys(next).forEach(function (team) {
                var groups = next[team] && next[team].groups;
                if (!Array.isArray(groups)) return;
                groups.forEach(function (group) {
                    var post = group && group.posts && group.posts[0];
                    if (post && !hasLikes(group) && !group.pendingAI && Number.isSafeInteger(post.minute)) {
                        removable.push({ team: team, group: group, minute: post.minute });
                    }
                });
            });
            removable.sort(function (a, b) { return a.minute - b.minute; });
            for (var i = 0; i < removable.length && exceedsLimit(); i++) {
                var item = removable[i];
                var owner = next[item.team];
                next[item.team] = Object.assign({}, owner, {
                    groups: owner.groups.filter(function (group) { return group !== item.group; })
                });
            }
            if (exceedsLimit()) return false;
        }
        state.communityEvents = next;
        fillEventQueue(key);
        return incoming.some(function (group) { return next[key].groups.indexOf(group) >= 0; });
    }

    function recordDisband(team) {
        var key = teamKey(team);
        if (!key) return;
        var state = wf.state;
        var known = (state.communityAI || {})[key] || (state.fandom || {})[key] || (state.communityEvents || {})[key] ||
            Object.keys(state.community || {}).some(function (author) {
                var groups = state.community[author];
                return Array.isArray(groups) && groups.some(function (group) { return group && group.team === key; });
            });
        if (!known) return;
        var prior = state.communityStorage;
        var archive = Object.assign({}, prior);
        archive.disbanded = Object.assign({}, archive.disbanded);
        archive.disbanded[key] = true;
        state.communityStorage = archive;
        if (!fits()) {
            if (prior) state.communityStorage = prior;
            else delete state.communityStorage;
        }
    }

    function markActive(team) {
        var key = teamKey(team);
        var archive = wf.state.communityStorage;
        if (!key || !archive || !archive.disbanded || !archive.disbanded[key]) return;
        var markers = Object.assign({}, archive.disbanded);
        delete markers[key];
        archive = Object.assign({}, archive, { disbanded: markers });
        if (!Object.keys(markers).length) delete archive.disbanded;
        if (Object.keys(archive).length) wf.state.communityStorage = archive;
        else delete wf.state.communityStorage;
    }

    async function findDisbanded(state, api, isCurrent) {
        var archive = state.communityStorage || {};
        var keys = new Set(Object.keys(state.communityAI || {}).concat(Object.keys(state.fandom || {}),
            Object.keys(state.communityEvents || {})));
        Object.keys(state.community || {}).forEach(function (author) {
            var groups = state.community[author];
            if (!Array.isArray(groups)) return;
            groups.forEach(function (group) { if (group && group.team) keys.add(group.team); });
        });
        var confirmed = new Set();
        var verifiedActive = new Set();
        var careers = new Map();
        var incomplete = false;
        var active = teamKey(api.activeTeam);
        for (var key of keys) {
            if (!isCurrent()) return null;
            var match = /^team_(\d+)_(\d+)$/.exec(key);
            if (!match || key === active) continue;
            var career = Number(match[1]);
            if (!careers.has(career)) {
                try {
                    var data = await api.cli('entity.reflect', { entity_id: career });
                    careers.set(career, api.teamEntries(data));
                } catch (error) {
                    careers.set(career, null);
                }
            }
            var entries = careers.get(career);
            var team = entries && entries.find(function (entry) {
                return entry && api.idValue(entry.teamId === undefined ? entry.TeamId : entry.teamId) === Number(match[2]);
            });
            if (!team) {
                var reliable = entries && entries.every(function (entry) {
                    return entry && Number.isSafeInteger(api.idValue(entry.teamId === undefined ? entry.TeamId : entry.teamId));
                });
                if (reliable && archive.disbanded && archive.disbanded[key] === true) confirmed.add(key);
                else incomplete = true;
            } else if (team.bDisbanded === true || team.disbanded === true || team.Disbanded === true || team.BDisbanded === true) {
                confirmed.add(key);
            } else verifiedActive.add(key);
        }
        return { teams: confirmed, active: verifiedActive, incomplete: incomplete };
    }

    function plan(state, reset, minute, teams) {
        var disbanded = teams.teams;
        var next = Object.assign({}, state);
        var prefs = Object.assign({}, state.communityAI);
        var fandom = Object.assign({}, state.fandom);
        var events = Object.assign({}, state.communityEvents);
        var archive = Object.assign({}, state.communityStorage);
        var cutoffs = Object.assign({}, archive.cutoffs);
        var markers = Object.assign({}, archive.disbanded);
        var pending = new Map();
        var unqueued = new Map();
        var removed = 0;
        var settingsRemoved = 0;
        var profilesRemoved = 0;
        var changedEvents = false;

        Object.keys(prefs).forEach(function (key) {
            var pref = prefs[key];
            if (!pref) return;
            var queue = Array.isArray(pref.queue) ? pref.queue : [];
            if (disbanded.has(key) && !queue.length) {
                delete prefs[key];
                settingsRemoved++;
                return;
            }
            queue.forEach(function (entry) {
                if (!entry || entry.event) return;
                var author = String(entry.author);
                if (!pending.has(author)) pending.set(author, new Set());
                pending.get(author).add(String(entry.id));
            });
            if (pref.enabled === false || disbanded.has(key)) return;
            var cursors = pref.cursors || {};
            Object.keys(cursors).forEach(function (author) {
                var cursor = cursors[author];
                if (!cursor || !/^\d+$/.test(cursor.id) || !Number.isFinite(Number(cursor.ticks))) return;
                if (!unqueued.has(author) || compare(cursor, unqueued.get(author)) < 0) unqueued.set(author, cursor);
            });
        });

        if (state.community) next.community = Object.assign({}, state.community);
        Object.keys(next.community || {}).forEach(function (author) {
            var groups = next.community[author];
            if (!Array.isArray(groups)) return;
            var retained = groups.filter(function (group) {
                if (!group || (pending.has(author) && pending.get(author).has(String(group.id)))) return true;
                var cursor = unqueued.get(author);
                var waiting = cursor && compare(group, cursor) > 0 && Array.isArray(group.posts) &&
                    group.posts.length && !group.posts.some(function (post) { return post && post.ai; });
                if (waiting) return true;
                var old = minute != null && Array.isArray(group.posts) && group.posts.length && group.posts.every(function (post) {
                    return post && Number.isSafeInteger(post.minute) && post.minute <= minute - HISTORY_DAYS * 1440;
                });
                if (!reset && !old && !disbanded.has(group.team)) return true;
                if (/^\d+$/.test(group.id) && (!cutoffs[author] || compare(group, cutoffs[author]) > 0)) {
                    cutoffs[author] = { id: group.id, ticks: group.ticks || 0 };
                }
                removed++;
                return false;
            });
            if (!retained.length) delete next.community[author];
            else if (retained.length !== groups.length) next.community[author] = retained;
        });

        Object.keys(fandom).forEach(function (key) {
            if (!reset && !disbanded.has(key)) return;
            window.ZoiPopFandom.detachTeam(next, key);
            delete fandom[key];
            profilesRemoved++;
        });

        Object.keys(events).forEach(function (key) {
            var entry = events[key];
            if (!entry || !Array.isArray(entry.groups)) return;
            var retained = entry.groups.filter(function (group) {
                return group && (group.pendingAI || (!reset && !disbanded.has(key) && Array.isArray(group.posts) && group.posts.some(function (post) {
                    return post && (minute == null || !Number.isSafeInteger(post.minute) ||
                        post.minute > minute - HISTORY_DAYS * 1440);
                })));
            });
            if (disbanded.has(key) && !retained.length) {
                delete events[key];
                changedEvents = true;
                return;
            }
            if (retained.length !== entry.groups.length) {
                events[key] = Object.assign({}, entry, { groups: retained });
                changedEvents = true;
            }
        });

        var staleMarkers = false;
        Object.keys(markers).forEach(function (key) {
            var queue = prefs[key] && prefs[key].queue;
            if (teams.active.has(key) || (disbanded.has(key) && !(Array.isArray(queue) && queue.length))) {
                delete markers[key];
                staleMarkers = true;
            }
        });
        if (!removed && !settingsRemoved && !profilesRemoved && !staleMarkers && !changedEvents) return null;
        if (Object.keys(cutoffs).length) archive.cutoffs = cutoffs;
        if (Object.keys(markers).length) archive.disbanded = markers;
        else delete archive.disbanded;
        next.communityAI = prefs;
        next.fandom = fandom;
        next.communityStorage = archive;
        next.communityEvents = events;
        COMPONENTS.forEach(function (key) {
            if (next[key] && !Object.keys(next[key]).length) delete next[key];
        });
        return next;
    }

    function mount(main, api, hooks) {
        var toggle = main.querySelector('.community-storage-toggle');
        var panel = main.querySelector('.community-storage');
        var total = panel.querySelector('.storage-total');
        var used = panel.querySelector('.storage-used');
        var bar = panel.querySelector('.storage-fill');
        var status = panel.querySelector('.storage-status');
        var clean = panel.querySelector('.storage-clean');
        var reset = panel.querySelector('.storage-reset');
        var operation = null;

        function format(value) {
            return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        }

        function update() {
            if (panel.style.display === 'none') return;
            var state = wf.state, subset = {};
            COMPONENTS.concat('communityFanRefs').forEach(function (key) {
                if (state[key] !== undefined) subset[key] = state[key];
            });
            var count = bytes(state);
            total.textContent = format(count) + ' / ' + format(LIMIT) + ' B (' + Math.round(count / LIMIT * 100) + '%)';
            used.textContent = format(Object.keys(subset).length ? bytes(subset) : 0) + ' B';
            bar.style.width = Math.min(100, count / LIMIT * 100) + '%';
            clean.disabled = reset.disabled = !!operation;
        }

        function close() {
            operation = null;
            status.textContent = '';
            if (panel.style.display !== 'none') hooks.showPanel(false);
        }

        async function run(erase, isCurrent) {
            var token = {};
            operation = token;
            var endLoading = erase ? null : hooks.beginOperationLoading('정리할 팬 커뮤 기록을 확인하고 있어요.');
            function valid() { return operation === token && isCurrent(); }
            try {
                status.textContent = ZoiPopText('정리할 팬 커뮤 기록을 확인하고 있어요.');
                update();
                var state = wf.state;
                var minute = null, teams = { teams: new Set(), active: new Set(), incomplete: false };
                if (!erase) {
                    minute = await hooks.clock().catch(function () { return null; });
                    if (!valid()) return;
                    teams = await findDisbanded(state, api, valid);
                }
                if (!valid()) return;
                if (hooks.busy()) {
                    status.textContent = ZoiPopText('불러오기나 AI 생성이 끝난 뒤 다시 시도해 주세요.');
                    return;
                }
                var before = bytes(state);
                var next = plan(state, erase, minute, teams);
                if (next) {
                    var after = bytes(next);
                    if (after > before && after > LIMIT) {
                        status.textContent = ZoiPopText('정리 정보를 저장할 여유 공간이 부족해요.');
                        return;
                    }
                    COMPONENTS.forEach(function (key) {
                        if (next[key] === undefined) delete state[key];
                        else state[key] = next[key];
                    });
                    eventRevision++;
                    hooks.redraw();
                    status.textContent = format(Math.max(0, before - after)) + ' B ' + ZoiPopText('확보');
                } else {
                    if (erase) eventRevision++;
                    status.textContent = ZoiPopText('정리할 팬 커뮤 기록이 없어요.');
                }
                if (!erase && (minute == null || teams.incomplete)) {
                    status.textContent += ' ' + ZoiPopText('확인하지 못한 기록은 유지했어요.');
                }
            } catch (error) {
                if (valid()) status.textContent = ZoiPopText('팬 커뮤 저장 기록을 정리하지 못했어요.');
                console.warn('[ZoiPop] Community storage maintenance failed', error);
            } finally {
                if (endLoading) endLoading();
                if (operation === token) {
                    operation = null;
                    if (!isCurrent()) status.textContent = '';
                    update();
                }
            }
        }

        function confirm(erase) {
            if (operation) return;
            if (hooks.busy()) {
                status.textContent = ZoiPopText('불러오기나 AI 생성이 끝난 뒤 다시 시도해 주세요.');
                return;
            }
            var context = hooks.context();
            function isCurrent() { return context === hooks.context() && main.style.display !== 'none'; }
            var question = erase
                ? '모든 팀의 팬 반응, 가상 팬 기록, 게임 활동·굿즈 글을 지울까요? AI 설정, 생성 대기 기록, 버블리 원본과 다른 기능의 저장은 보관합니다.'
                : '게임 내 14일이 지난 버블리 반응과 게임 활동·굿즈 글을 정리할까요? 해체가 확인된 팀은 해당 기록과 가상 팬 기록, 대기가 없는 AI 설정도 정리합니다. 대기열과 대기 중인 글은 보관합니다.';
            api.setConfirmation(ZoiPopText(question), function () {
                if (!isCurrent()) return;
                if (hooks.busy()) {
                    status.textContent = ZoiPopText('불러오기나 AI 생성이 끝난 뒤 다시 시도해 주세요.');
                    return;
                }
                return run(erase, isCurrent);
            });
        }

        toggle.addEventListener('click', function () {
            hooks.showPanel(panel.style.display === 'none');
            update();
        });
        clean.addEventListener('click', function () { confirm(false); });
        reset.addEventListener('click', function () { confirm(true); });
        return { update: update, close: close };
    }

    return { bytes: bytes, fits: fits, teamKey: teamKey, suppresses: suppresses, recordDisband: recordDisband,
        markActive: markActive, eventsFor: eventsFor, saveEvents: saveEvents,
        eventTypes: eventTypes, fillEventQueue: fillEventQueue, clearEventQueue: clearEventQueue,
        eventRevision: function () { return eventRevision; }, mount: mount };
})();
