window.ZoiPopAI = (function () {
    'use strict';

    function clip(value, limit) {
        if (typeof value !== 'string') return '';
        var chars = Array.from(value.replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim());
        return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
    }

    function readLines(reply, count, items) {
        if (!Array.isArray(reply.reactions) || reply.reactions.length !== count) return null;
        var lines = [];
        for (var i = 0; i < count; i++) {
            var value = reply.reactions[i];
            if (typeof value !== 'string') return null;
            var line = value.trim();
            if (!line || line.length > 140 || /[\x00-\x1f\x7f]/.test(line)) return null;
            lines.push(line);
        }
        var offset = 0;
        if (items.some(function (item) {
            var group = lines.slice(offset, offset + item.posts.length);
            offset += group.length;
            return group.some(function (line, index) { return group.indexOf(line) !== index; });
        })) return null;
        return lines;
    }

    function newer(feed, cursor) {
        return feed.ticks > cursor.ticks ||
            (feed.ticks === cursor.ticks && Number(feed.id) > Number(cursor.id));
    }

    function cursor(feed) {
        return feed ? { ticks: feed.ticks, id: feed.id } : { ticks: 0, id: '0' };
    }

    function mount(main, api, readFeeds, redraw, fits) {
        var BATCH_LIMIT = 60;
        var QUEUE_LIMIT = 100;
        var DEFAULT_LIMIT = 10;
        var button = main.querySelector('.timeline-toggle');
        var settingsButton = main.querySelector('.timeline-settings');
        var options = main.querySelector('.timeline-options');
        var consent = main.querySelector('.timeline-consent');
        var enable = main.querySelector('.timeline-enable');
        var status = main.querySelector('.timeline-status');
        var code = main.querySelector('.local-code');
        var connect = main.querySelector('.local-connect');
        var connectionStatus = main.querySelector('.connection-status');
        var mode = main.querySelector('.timeline-mode');
        var limit = main.querySelector('.timeline-limit');
        var usage = main.querySelector('.ai-usage');
        var detail = main.querySelector('.usage-detail');
        var queuePanel = main.querySelector('.timeline-queue');
        var countLabel = main.querySelector('.timeline-count');
        var retry = main.querySelector('.timeline-retry');
        var loadingCard = main.querySelector('.timeline-loading');
        var progress = main.querySelector('.timeline-progress');
        var stop = main.querySelector('.timeline-cancel');
        var actor, key, rosterKey, revision = 0, loading = true, optingIn = false;
        var active, cancellation, manual, lastMessage = '';
        var connectionKey = '', connected = false, checking = false;
        var connectionMessage = '', generationBlocked = false, usageDay = '', usedToday = 0;
        var usageRequest = 0;

        var errors = {
            network: '로컬 서버에 연결할 수 없어요. Python 서버와 게임의 연결을 확인해 주세요.',
            connection_code: '연결 코드가 맞지 않아요. Python 콘솔의 최신 코드를 입력해 주세요.',
            origin: '게임 화면의 로컬 접근이 허용되지 않았어요. Python 서버의 연결 설정을 확인해 주세요.',
            cli_missing: 'Codex CLI를 찾을 수 없어요. PATH를 확인하고 다시 연결해 주세요.',
            login: 'Codex에서 ChatGPT 로그인이 필요해요. codex login 후 다시 연결해 주세요.',
            model: '현재 계정에서 이 모델을 사용할 수 없어요. Python 콘솔의 모델 오류를 확인해 주세요.',
            quota: 'Codex 구독 사용량에 도달했어요. 사용량이 갱신되면 다시 시도해 주세요.',
            daily_limit: '일일 생성 요청 한도에 도달했어요.',
            busy: '로컬 서버에서 다른 생성 요청을 처리 중이에요. 잠시 뒤 다시 시도해 주세요.',
            rate_limit: '로컬 서버 요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
            timeout: 'AI 생성 시간이 초과됐어요. 다시 시도할 수 있어요.',
            invalid_output: 'AI 응답 형식이 올바르지 않아요. 다시 시도할 수 있어요.',
            cancelled: '생성을 취소했어요. 기본 반응을 보고 나중에 다시 시도할 수 있어요.',
            storage: '저장 공간이 부족해 새 글을 저장하지 못했어요.'
        };

        function errorText(error) {
            return ZoiPopText(errors[error.code] || 'AI 요청에 실패했어요. Python 콘솔을 확인해 주세요.');
        }

        function teamKey(id) {
            if (!id) return null;
            var team = api.activeTeam;
            return team ? 'team_' + team.careerId + '_' + team.teamId : 'solo_' + id;
        }

        function roster(id) {
            var team = api.activeTeam;
            return [id].concat(team ? team.ids : []).filter(function (value, i, values) {
                return value > 0 && values.indexOf(value) === i;
            }).slice(0, 5).sort(function (a, b) { return a - b; });
        }

        function sameScope() {
            return !!actor && api.currentId === actor && key === teamKey(actor) &&
                rosterKey === roster(actor).join(',');
        }

        function preferences() {
            return actor && wf.state.communityAI && wf.state.communityAI[key];
        }

        function setting() {
            var pref = preferences();
            return pref && pref.enabled !== false ? pref : null;
        }

        function createPreferences() {
            var all = wf.state.communityAI || (wf.state.communityAI = {});
            return all[key] || (all[key] = { enabled: false, cursors: {}, queue: [] });
        }

        function queue(pref) {
            return pref && Array.isArray(pref.queue) ? pref.queue : [];
        }

        function settings(pref) {
            return {
                mode: pref && pref.mode === 'manual' ? 'manual' : 'auto',
                limit: pref && Number.isInteger(pref.limit) ? Math.max(1, Math.min(100, pref.limit)) : DEFAULT_LIMIT
            };
        }

        function members(id) {
            return id === actor && setting() ? roster(id) : [id];
        }

        function localDay() {
            var now = new Date();
            return now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) +
                '-' + ('0' + now.getDate()).slice(-2);
        }

        function noteUsage(data) {
            if (!data || data.day !== localDay() || !Number.isInteger(data.today)) return;
            if (usageDay !== data.day) usedToday = 0;
            usageDay = data.day;
            usedToday = Math.max(usedToday, data.today);
        }

        function atDailyLimit(pref) {
            return usageDay === localDay() && usedToday >= settings(pref).limit;
        }

        function localRequest(path, data, token, timeout, job) {
            return new Promise(function (resolve, reject) {
                var xhr = new XMLHttpRequest();
                if (job) job.xhr = xhr;
                xhr.open('POST', 'http://127.0.0.1:18765/' + path, true);
                xhr.timeout = timeout;
                xhr.setRequestHeader('Content-Type', 'application/json');
                xhr.setRequestHeader('X-ZoiPop-Key', token);
                xhr.onload = function () {
                    try {
                        var reply = JSON.parse(xhr.responseText);
                        if (xhr.status !== 200) {
                            var error = new Error('Local HTTP ' + xhr.status);
                            error.code = reply.code;
                            error.usage = reply.usage;
                            throw error;
                        }
                        resolve(reply);
                    } catch (error) { reject(error); }
                };
                xhr.onerror = xhr.ontimeout = xhr.onabort = function () {
                    reject({ code: 'network' });
                };
                xhr.send(JSON.stringify(data));
            });
        }

        function showOptions(show) {
            options.style.display = show ? 'block' : 'none';
            settingsButton.setAttribute('aria-expanded', String(show));
        }

        function update(message) {
            var pref = setting();
            var policy = settings(preferences());
            var queued = queue(pref);
            var authors = actor ? roster(actor) : [];
            if (message !== undefined) lastMessage = message;
            status.textContent = lastMessage;
            button.textContent = pref ? ZoiPopText('팀 AI ON') : 'AI OFF';
            button.setAttribute('aria-pressed', String(!!pref));
            button.disabled = loading || !actor || optingIn;
            consent.hidden = !!pref || !actor;
            enable.disabled = button.disabled;
            mode.disabled = limit.disabled = loading || !actor || optingIn;
            mode.value = policy.mode;
            if (document.activeElement !== limit || limit.disabled) limit.value = policy.limit;
            connect.textContent = connectionKey ? ZoiPopText('다시 연결') : ZoiPopText('연결');
            connect.disabled = checking;
            connectionStatus.textContent = checking ? ZoiPopText('로컬 연결 확인 중…') : connectionMessage ||
                (connected ? ZoiPopText('로컬 서버 연결됨') : ZoiPopText('로컬 서버 연결 필요'));
            queuePanel.hidden = !pref || !queued.length;
            countLabel.textContent = ZoiPopText('대기 중인 버블리 글 ') + queued.length;
            retry.disabled = loading || !!active || !!cancellation ||
                !queued.some(function (item) { return authors.indexOf(item.author) >= 0; });
            loadingCard.hidden = !active;
            progress.textContent = active ? ZoiPopText('AI 반응 생성 중…') + ' (' +
                ZoiPopText('글 수: ') + active.items.length + ', ' +
                ZoiPopText('리액션 요청 수: ') + active.posts.length + ')' : '';
        }

        function showUsage(data) {
            var day = localDay();
            var en = ZoiPopI18n.isEnglish;
            noteUsage(data);
            usage.textContent = (en ? 'Codex · Today ' : 'Codex · 오늘 ') + (usageDay === day ? usedToday : 0)
                + (en ? ' · Total ' : '회 · 누적 ') + (data.total || 0) + (en ? '' : '회');
            detail.textContent = (en ? 'Latest server session ' : '최근 서버 세션 ') + (data.session || 0)
                + (en ? ' · Total failures ' : ' · 누적 실패 ') + (data.failed || 0)
                + (en ? '\nPosts / reactions ' : '\n누적 처리 글 / 반응 ') + (data.posts || 0) + ' / ' + (data.reactions || 0)
                + (data.history || []).map(function (h) {
                    return '\n' + h.time + ' · ' + h.posts + ' → ' + h.reactions + ' '
                        + (h.status === 'ok' ? '✓' : h.status === 'pending' ? '…' : h.status === 'cancelled' ? '–' : '×');
                }).join('');
        }

        function connectionError(error) {
            usageRequest++;
            connected = false;
            connectionMessage = errorText(error);
            if (error.code === 'connection_code') connectionKey = '';
        }

        async function refreshUsage() {
            if (!connectionKey || checking) return;
            var token = connectionKey;
            var request = ++usageRequest;
            try {
                var data = await localRequest('usage', {}, token, 5000);
                if (request !== usageRequest) return;
                if (!connectionMessage || !generationBlocked) {
                    connected = true;
                    connectionMessage = '';
                }
                showUsage(data);
            } catch (error) {
                if (request !== usageRequest) return;
                connectionError(error);
                usage.textContent = ZoiPopText('요청 기록 조회 실패');
            }
            update();
            pump();
        }

        connect.addEventListener('click', async function () {
            var token = code.value.trim() || connectionKey;
            if (!token || checking) return;
            ++usageRequest;
            checking = true;
            update();
            try {
                var data = await localRequest('connect', {}, token, 12000);
                connectionKey = token;
                code.value = '';
                connected = true;
                generationBlocked = !!data.code;
                connectionMessage = data.code ? errorText(data) : '';
                showUsage(data);
            } catch (error) {
                connectionError(error);
            } finally {
                checking = false;
                update();
                pump();
            }
        });

        usage.textContent = 'Codex';
        usage.addEventListener('click', function () {
            detail.style.display = detail.style.display === 'none' ? 'block' : 'none';
            refreshUsage();
        });
        settingsButton.addEventListener('click', function () {
            var show = options.style.display === 'none';
            showOptions(show);
            if (show) refreshUsage();
        });

        function cancelActive(message) {
            manual = null;
            var job = active;
            active = null;
            if (job && job.xhr) {
                job.xhr.abort();
                cancellation = localRequest('cancel', { requestId: job.id }, job.connectionKey, 5000)
                    .catch(function () {}).then(function () {
                        cancellation = null;
                        update();
                        pump();
                    });
            }
            update(message);
            redraw();
        }

        stop.addEventListener('click', function () {
            // Preserve every existing queued post for explicit retry after stopping.
            queue(setting()).forEach(function (item) { item.retry = true; });
            cancelActive(errorText({ code: 'cancelled' }));
        });

        button.addEventListener('click', function () {
            if (button.disabled || !sameScope()) return;
            var pref = setting();
            if (!pref) {
                showOptions(true);
                return;
            }
            pref.enabled = false;
            pref.cursors = {};
            pref.queue = [];
            cancelActive('');
        });

        enable.addEventListener('click', async function () {
            if (loading || optingIn || !sameScope() || setting()) return;
            var token = ++revision;
            var id = actor;
            optingIn = true;
            update();
            try {
                // Capture the latest source for each member at consent time.
                var ids = roster(id), cursors = {};
                for (var i = 0; i < ids.length; i++) {
                    var data = await readFeeds(ids[i]);
                    if (revision !== token || !sameScope()) return;
                    cursors[ids[i]] = cursor(data.feeds[0]);
                }
                var pref = createPreferences();
                pref.enabled = true;
                pref.cursors = cursors;
                pref.queue = [];
                if (!fits()) {
                    pref.enabled = false;
                    pref.cursors = {};
                    update(errorText({ code: 'storage' }));
                    return;
                }
                redraw();
                update(ZoiPopText('다음 버블리 글부터 AI 반응을 생성합니다.'));
            } catch (error) {
                if (revision === token) update(ZoiPopText('버블리 목록 확인 실패'));
            } finally {
                if (revision === token) {
                    optingIn = false;
                    update();
                }
            }
        });

        function policyChanged() {
            if (loading || !sameScope()) return;
            var pref = createPreferences();
            var previous = settings(pref);
            var value = Number(limit.value);
            pref.mode = mode.value;
            pref.limit = Number.isInteger(value) ? Math.max(1, Math.min(100, value)) : previous.limit;
            limit.value = pref.limit;
            if (!fits()) {
                pref.mode = previous.mode;
                pref.limit = previous.limit;
                limit.value = previous.limit;
                update(errorText({ code: 'storage' }));
                return;
            }
            update();
            pump();
        }

        mode.addEventListener('change', policyChanged);
        limit.addEventListener('change', policyChanged);

        function keeps(author, id) {
            var prefs = wf.state.communityAI || {};
            return Object.keys(prefs).some(function (team) {
                return queue(prefs[team]).some(function (item) { return item.author === author && item.id === id; });
            });
        }

        function needsScan(author, feed) {
            var pref = setting();
            if (!pref || !sameScope()) return false;
            var last = (pref.cursors || {})[author];
            return !last || newer(feed, last);
        }

        function scanCandidates(author, feeds) {
            var pref = setting();
            var last = pref && pref.cursors && pref.cursors[author];
            if (!last || !sameScope()) return [];
            return feeds.filter(function (feed) { return newer(feed, last); }).slice(-QUEUE_LIMIT);
        }

        function observe(entries) {
            var pref = setting();
            if (!pref || !sameScope()) return;
            var store = wf.state.community;
            var backlog = pref.queue || (pref.queue = []);
            var cursors = pref.cursors || (pref.cursors = {});
            var overflow = false;
            entries.forEach(function (entry) {
                var author = entry.id, last = cursors[author], feeds = entry.feeds;
                if (!last) {
                    // Existing posts belonging to a newly joined member have no consent baseline.
                    cursors[author] = cursor(feeds[0]);
                    return;
                }
                for (var i = feeds.length - 1; i >= 0; i--) {
                    var feed = feeds[i], group = feed.standardGroup;
                    if (!newer(feed, last)) continue;
                    if (!group) break;
                    if ((feed.publicText || feed.photo) && group.posts.length && !keeps(author, feed.id) &&
                        !group.posts.some(function (post) { return post.ai; })) {
                        if (backlog.length >= QUEUE_LIMIT) {
                            overflow = true;
                            break;
                        }
                        var item = { author: author, id: feed.id, ticks: feed.ticks, text: clip(feed.publicText, 600),
                            topic: clip(feed.topic && feed.topic.id, 40) || 'update',
                            tags: clip(feed.publicTags, 120), photo: !!feed.photo, retry: false };
                        var before = store[author];
                        store[author] = before.filter(function (known) { return known.id !== group.id; }).concat(group);
                        backlog.push(item);
                        cursors[author] = cursor(feed);
                        if (!fits()) {
                            store[author] = before;
                            backlog.pop();
                            cursors[author] = last;
                            overflow = true;
                            break;
                        }
                    }
                    last = cursors[author] = cursor(feed);
                }
            });
            update(overflow ? ZoiPopText('AI 대기열에 공간이 부족해 일부 글은 다음 확인 때 다시 읽습니다.') : undefined);
            pump();
        }

        function selectionChanged(id) {
            if (actor && id && id !== actor) {
                revision++;
                optingIn = false;
                loading = true;
                actor = null;
                cancelActive('');
            }
        }

        function commit(job, lines, slots) {
            var table = wf.state.fandom || (wf.state.fandom = {});
            var old = table[key];
            var before = job.posts.map(function (post) { return Object.assign({}, post); });
            var backlog = job.pref.queue;
            job.posts.forEach(function (post, i) { Object.assign(post, slots[i], { text: lines[i], ai: true }); });
            job.pref.queue = backlog.filter(function (item) { return job.records.indexOf(item) < 0; });
            table[key] = job.plan.state;
            if (fits()) return true;
            job.pref.queue = backlog;
            if (old) table[key] = old;
            else delete table[key];
            job.posts.forEach(function (post, i) {
                delete post.fan; delete post.replyTo; delete post.ai;
                Object.assign(post, before[i]);
            });
            return false;
        }

        function finish(job, error) {
            if (active !== job) return;
            active = null;
            if (error) {
                noteUsage(error.usage);
                if (['network', 'connection_code', 'origin'].indexOf(error.code) >= 0) connectionError(error);
                if (['cli_missing', 'login', 'model', 'quota'].indexOf(error.code) >= 0) {
                    generationBlocked = true;
                    connectionMessage = errorText(error);
                }
                if (!connected || generationBlocked || error.code === 'daily_limit' ||
                    ['busy', 'rate_limit', 'storage'].indexOf(error.code) >= 0) {
                    manual = null;
                    update(errorText(error));
                    redraw();
                    return;
                }
            }
            update(error ? errorText(error) : ZoiPopText('AI 반응 생성 완료'));
            redraw();
            refreshUsage();
            pump();
        }

        async function start(job) {
            try {
                job.plan = ZoiPopFandom.plan(job, (wf.state.fandom || {})[key]);
                var reply = await localRequest('generate', {
                    requestId: job.id, reactionCount: job.posts.length, dailyLimit: settings(job.pref).limit,
                    language: ZoiPopI18n.isEnglish ? 'en' : 'ko', batch: job.plan.batch
                }, job.connectionKey, 620000, job);
                if (active !== job) return;
                if (wf.state !== job.save || !sameScope() || setting() !== job.pref) {
                    cancelActive('');
                    return;
                }
                var lines = reply.requestId === job.id && readLines(reply, job.posts.length, job.items);
                noteUsage(reply.usage);
                var slots = lines && ZoiPopFandom.resolve(job.plan, reply.newFans);
                if (!slots) throw { code: 'invalid_output' };
                if (!commit(job, lines, slots)) throw { code: 'storage' };
                finish(job);
            } catch (error) {
                if (active !== job) return;
                if (wf.state !== job.save || !sameScope() || setting() !== job.pref) {
                    cancelActive('');
                    return;
                }
                if (error.code === 'network' && job.xhr) {
                    localRequest('cancel', { requestId: job.id }, job.connectionKey, 5000).catch(function () {});
                }
                finish(job, error);
            }
        }

        function pump() {
            var pref = setting();
            if (loading || optingIn || active || cancellation || checking || !connected ||
                generationBlocked || !pref || !sameScope()) return;
            if (!manual && settings(pref).mode !== 'auto') return;
            if (atDailyLimit(pref)) {
                manual = null;
                if (queue(pref).some(function (item) { return !item.retry; })) update(errorText({ code: 'daily_limit' }));
                return;
            }
            var ids = roster(actor), team = api.activeTeam || {}, names = team.memberNames || {};
            var store = wf.state.community || {};
            var job = {
                id: 'timeline_' + Date.now() + '_' + Math.floor(Math.random() * 1000000),
                save: wf.state, pref: pref, connectionKey: connectionKey,
                group: clip(team.teamName, 40), ids: ids, posts: [], items: [], records: [],
                members: ids.map(function (id, i) {
                    return { name: clip(names[id], 40) || ZoiPopText('멤버') + (i + 1) };
                })
            };
            var records = queue(pref).slice().sort(function (a, b) { return a.ticks - b.ticks || Number(a.id) - Number(b.id); });
            for (var i = 0; i < records.length; i++) {
                var item = records[i];
                if (ids.indexOf(item.author) < 0 || (manual ? !manual.has(item) : item.retry)) continue;
                var source = (store[item.author] || []).find(function (group) { return group.id === item.id; });
                if (!source || !source.posts.length) continue;
                var posts = source.posts.slice().sort(function (a, b) { return a.minute - b.minute; });
                if (job.posts.length + posts.length > BATCH_LIMIT) break;
                job.items.push(Object.assign({}, item, { posts: posts }));
                job.posts = job.posts.concat(posts);
                job.records.push(item);
            }
            if (!job.items.length) {
                manual = null;
                return;
            }
            job.records.forEach(function (item) {
                // If a save is loaded during or after dispatch, automatic mode cannot replay it.
                item.retry = true;
                if (manual) manual.delete(item);
            });
            active = job;
            update();
            redraw();
            start(job);
        }

        retry.addEventListener('click', function () {
            if (!sameScope() || active || cancellation) return;
            if (!connected || generationBlocked) {
                showOptions(true);
                update(connectionMessage || ZoiPopText('먼저 로컬 Python에 연결하세요.'));
                return;
            }
            if (atDailyLimit(setting())) {
                update(errorText({ code: 'daily_limit' }));
                return;
            }
            manual = new Set(queue(setting()));
            pump();
        });

        update();
        return {
            enabled: function (id) { return id === actor && !!setting(); },
            isPending: function (post) { return !!active && active.posts.indexOf(post) >= 0; },
            selectionChanged: selectionChanged,
            observe: observe, members: members, setting: setting, keeps: keeps, needsScan: needsScan,
            scanCandidates: scanCandidates,
            poll: pump,
            loading: function () {
                revision++;
                loading = true;
                optingIn = false;
                update();
            },
            bind: function (id) {
                var next = teamKey(id), nextRoster = id ? roster(id).join(',') : '';
                if (actor !== id || key !== next || rosterKey !== nextRoster) cancelActive('');
                actor = id;
                key = next;
                rosterKey = nextRoster;
                var prefs = wf.state.communityAI;
                if (id && prefs) {
                    var ids = roster(id);
                    ids.forEach(function (member) {
                        var old = prefs[member];
                        if (!old || !old.cursor) return;
                        if (!prefs[key]) prefs[key] = { cursors: {} };
                        var cursors = prefs[key].cursors || (prefs[key].cursors = {});
                        if (!cursors[member]) cursors[member] = old.cursor;
                        delete prefs[member];
                    });
                    var pref = setting();
                    if (pref) {
                        if (queue(pref).some(function (item) { return ids.indexOf(item.author) < 0; })) {
                            pref.queue = queue(pref).filter(function (item) { return ids.indexOf(item.author) >= 0; });
                        }
                        Object.keys(pref.cursors || {}).forEach(function (member) {
                            if (ids.indexOf(Number(member)) < 0) delete pref.cursors[member];
                        });
                    }
                }
                update();
            },
            ready: function () {
                loading = false;
                update();
                if (connectionKey) refreshUsage();
                else pump();
            },
            reset: function () {
                revision++;
                actor = key = rosterKey = null;
                loading = true;
                optingIn = false;
                cancelActive('');
            }
        };
    }

    return { mount: mount };
})();
