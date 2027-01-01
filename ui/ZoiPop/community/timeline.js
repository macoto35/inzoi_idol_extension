window.ZoiPopAI = (function () {
    'use strict';

    function clip(value, limit) {
        if (typeof value !== 'string') return '';
        var chars = Array.from(value.replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim());
        chars = chars.filter(function (char) { return !/^[\ud800-\udfff]$/.test(char); });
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

    function mount(main, api, readFeeds, redraw, fits, currentMinute, showOptions, baselineEvents, setGenerationLoading,
        beginOperationLoading) {
        var storage = window.ZoiPopCommunityStorage;
        var BATCH_LIMIT = 60;
        var QUEUE_LIMIT = 100;
        var DEFAULT_LIMIT = 10;
        var eventTopics = { 'stage-booked': 'show', performance: 'show', 'goods-release': 'goods',
            'goods-purchase': 'goods', debut: 'debut', 'fan-meeting': 'meet', 'awards-ceremony': 'ceremony', award: 'award' };
        var eventRanges = { 'stage-booked': [3, 5], performance: [5, 8],
            'goods-release': [3, 5], 'goods-purchase': [1, 3] };
        var positions = ['lead-vocal', 'sub-vocal', 'lead-dancer', 'sub-dancer', 'rapper', 'all-rounder', 'producer'];
        var indicator = main.querySelector('.timeline-indicator');
        var settingsButton = main.querySelector('.timeline-settings');
        var options = main.querySelector('.timeline-options');
        var consent = main.querySelector('.timeline-consent');
        var enable = main.querySelector('.timeline-enable');
        var optOut = main.querySelector('.timeline-opt-out');
        var disable = main.querySelector('.timeline-disable');
        var status = main.querySelector('.timeline-status');
        var code = main.querySelector('.local-code');
        var codeHint = main.querySelector('.local-code-hint');
        var connect = main.querySelector('.local-connect');
        var connectionStatus = main.querySelector('.connection-status');
        var limit = main.querySelector('.timeline-limit');
        var usage = main.querySelector('.ai-usage');
        var detail = main.querySelector('.usage-detail');
        var countLabel = main.querySelector('.timeline-count');
        var queueList = main.querySelector('.timeline-queue-items');
        var retry = main.querySelector('.timeline-retry');
        var retryReason = main.querySelector('#timeline-retry-reason');
        var actor, key, rosterKey, revision = 0, loading = true, optingIn = false;
        var active, cancellation, lastMessage = '';
        var connectionKey = '', connected = false, checking = false;
        var connectionMessage = '', generationBlocked = false, usageDay = '', usedToday = 0;
        var usageRequest = 0;
        var limitDraft = String(DEFAULT_LIMIT), limitKey, limitSave;
        var failedRecords = new WeakSet();
        var queueSignature;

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
            game_clock: '게임 시각을 확인한 뒤 다시 생성해 주세요.',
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

        function eventSource(item) {
            var groups = storage.eventsFor(api.activeTeam).groups || [];
            return groups.find(function (group) { return group.id === item.id && group.pendingAI; });
        }

        function eventPosts(source) {
            var range = eventRanges[source.subtype] || [2, 4];
            var seed = 0;
            for (var i = 0; i < source.id.length; i++) seed = (Math.imul(seed, 31) + source.id.charCodeAt(i)) >>> 0;
            var count = range[0] + seed % (range[1] - range[0] + 1);
            var posts = [source.posts[0]];
            for (var slot = 1; slot < count; slot++) {
                posts.push({ minute: posts[0].minute, likes: (seed + slot) % 18,
                    replies: (seed + slot) % 3, shares: (seed + slot) % 5 });
            }
            return posts;
        }

        function allowedFallback(item) {
            return item.fallback === true || failedRecords.has(item);
        }

        function markFallback(records) {
            var legacy = [];
            records.forEach(function (item) {
                if (item.fallback === undefined) legacy.push(item);
                item.fallback = true;
            });
            if (legacy.length && !fits()) {
                legacy.forEach(function (item) {
                    delete item.fallback;
                    failedRecords.add(item);
                });
            }
        }

        function dailyLimit(pref) {
            return pref && Number.isInteger(pref.limit) ? Math.max(1, Math.min(100, pref.limit)) : DEFAULT_LIMIT;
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
            return usageDay === localDay() && usedToday >= dailyLimit(pref);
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

        function retryDisabledReason(pref, queued) {
            if (loading || optingIn) return 'AI 설정을 확인하고 있어요.';
            if (!actor) return '선택된 팀의 정보를 확인해 주세요.';
            if (!pref) return 'AI 설정에서 AI를 켜 주세요.';
            if (checking) return '로컬 연결 확인 중…';
            if (active) return 'AI 반응 생성 중…';
            if (cancellation) return 'AI 생성을 취소하고 있어요.';
            var authors = roster(actor);
            if (!queued.some(function (item) {
                return item.event ? !!eventSource(item) : authors.indexOf(item.author) >= 0;
            })) {
                return '생성 대기 중인 소식이 없어요.';
            }
            return '';
        }

        function updateQueue(queued) {
            var items = queued.map(function (item) {
                var generating = active && active.records.indexOf(item) >= 0;
                var source = item.event && eventSource(item);
                return [item.author, item.id, source ? source.quote : item.text, item.photo,
                    generating ? 'AI 반응 생성 중…' : allowedFallback(item) ? 'AI 재시도 대기' : 'AI 생성 대기',
                    item.event ? storage.eventTypes[item.event] : '버블리'];
            });
            var signature = JSON.stringify(items);
            if (signature === queueSignature) return;
            queueSignature = signature;
            var scroll = queueList.scrollTop;
            queueList.hidden = !items.length;
            queueList.textContent = '';
            var fragment = document.createDocumentFragment();
            items.forEach(function (item) {
                var row = document.createElement('li');
                var state = document.createElement('span');
                state.textContent = ZoiPopText(item[5]) + ' · ' + ZoiPopText(item[4]);
                var quote = document.createElement('blockquote');
                quote.textContent = item[2] || ZoiPopText(item[3] ? '[사진]' : '버블리');
                row.appendChild(state);
                row.appendChild(quote);
                fragment.appendChild(row);
            });
            queueList.appendChild(fragment);
            queueList.scrollTop = scroll;
        }

        function update(message) {
            var pref = setting();
            if (pref && sameScope()) storage.fillEventQueue(key);
            var queued = queue(pref);
            if (message !== undefined) lastMessage = message;
            status.textContent = lastMessage;
            var indicatorText = ZoiPopText(pref ? 'AI ON' : 'AI OFF');
            if (indicator.textContent !== indicatorText) indicator.textContent = indicatorText;
            indicator.setAttribute('data-enabled', String(!!pref));
            consent.style.display = !pref && actor ? 'flex' : 'none';
            optOut.style.display = pref ? 'block' : 'none';
            enable.disabled = disable.disabled = limit.disabled = loading || !actor || optingIn;
            if (document.activeElement !== limit || limit.disabled || key !== limitKey || wf.state !== limitSave) {
                limit.value = limitDraft = String(dailyLimit(preferences()));
                limitKey = key;
                limitSave = wf.state;
            }
            connect.textContent = connectionKey ? ZoiPopText('다시 연결') : ZoiPopText('연결');
            connect.disabled = checking;
            connectionStatus.textContent = checking ? ZoiPopText('로컬 연결 확인 중…') : connectionMessage ||
                (connected ? ZoiPopText('로컬 서버 연결됨') : ZoiPopText('로컬 서버 연결 필요'));
            var types = ['버블리', '콘서트', '굿즈', '데뷔', '팬 미팅', '시상식', '수상'];
            var counts = {};
            queued.forEach(function (item) {
                var type = item.event ? storage.eventTypes[item.event] : '버블리';
                counts[type] = (counts[type] || 0) + 1;
            });
            var breakdown = types.filter(function (type) { return counts[type]; }).map(function (type) {
                return ZoiPopText(type) + ' ' + counts[type];
            });
            countLabel.textContent = ZoiPopText('대기 중인 소식 {count}건').replace('{count}', String(queued.length)) +
                (breakdown.length ? ' (' + breakdown.join(' · ') + ')' : '');
            updateQueue(queued);
            var reason = retryDisabledReason(pref, queued);
            retry.disabled = !!reason;
            var reasonText = reason ? ZoiPopText(reason) : '';
            if (retryReason.textContent !== reasonText) retryReason.textContent = reasonText;
            retryReason.style.display = reasonText ? 'block' : 'none';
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
            if (active) active.approval.records.clear();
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
        }

        var codeFocused = false;
        function updateCodeHint() {
            codeHint.style.display = codeFocused || code.value !== '' ? 'none' : '';
        }

        code.addEventListener('focus', function () {
            codeFocused = true;
            updateCodeHint();
        });
        code.addEventListener('blur', function () {
            codeFocused = false;
            updateCodeHint();
        });
        code.addEventListener('input', updateCodeHint);
        code.addEventListener('change', updateCodeHint);
        updateCodeHint();
        connect.addEventListener('click', async function () {
            var token = code.value.trim() || connectionKey;
            if (!token || checking) return;
            ++usageRequest;
            checking = true;
            var endLoading = beginOperationLoading('로컬 연결 확인 중…');
            try {
                update();
                var data = await localRequest('connect', {}, token, 12000);
                connectionKey = token;
                code.value = '';
                updateCodeHint();
                connected = true;
                generationBlocked = !!data.code;
                if (active && (generationBlocked || token !== active.approval.connectionKey)) active.approval.records.clear();
                connectionMessage = data.code ? errorText(data) : '';
                showUsage(data);
            } catch (error) {
                connectionError(error);
            } finally {
                checking = false;
                endLoading();
                update();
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
            var job = active;
            active = null;
            if (job) setGenerationLoading(null);
            if (job && job.xhr) {
                job.xhr.abort();
                cancellation = localRequest('cancel', { requestId: job.id }, job.approval.connectionKey, 5000)
                    .catch(function () {}).then(function () {
                        cancellation = null;
                        update();
                    });
            }
            update(message);
            redraw();
        }

        function cancelGeneration() {
            if (active && approvalIsCurrent(active.approval)) markFallback(active.records);
            cancelActive(errorText({ code: 'cancelled' }));
        }

        disable.addEventListener('click', function () {
            if (disable.disabled || !sameScope()) return;
            var pref = setting();
            if (!pref) return;
            pref.enabled = false;
            pref.cursors = {};
            pref.queue = [];
            delete pref.eventSince;
            storage.clearEventQueue(api.activeTeam);
            cancelActive('');
        });

        enable.addEventListener('click', async function () {
            if (loading || optingIn || !sameScope() || setting()) return;
            var token = ++revision;
            var id = actor;
            optingIn = true;
            var endLoading = beginOperationLoading('AI 설정을 확인하고 있어요.');
            try {
                update();
                // Capture the latest source for each member at consent time.
                var ids = roster(id), cursors = {}, feeds = [];
                for (var i = 0; i < ids.length; i++) {
                    var data = await readFeeds(ids[i]);
                    if (revision !== token || !sameScope()) return;
                    cursors[ids[i]] = cursor(data.feeds[0]);
                    feeds.push({ author: ids[i], feeds: data.feeds });
                }
                var minute = await baselineEvents(id, feeds, function () { return revision === token && sameScope(); });
                if (revision !== token || !sameScope()) return;
                var pref = createPreferences();
                pref.enabled = true;
                pref.cursors = cursors;
                pref.queue = [];
                if (Number.isSafeInteger(minute)) pref.eventSince = minute;
                if (!fits()) {
                    pref.enabled = false;
                    pref.cursors = {};
                    delete pref.eventSince;
                    update(errorText({ code: 'storage' }));
                    return;
                }
                redraw();
                update(ZoiPopText('새 버블리 글과 활동·굿즈 소식을 생성 대기열에 추가합니다.'));
            } catch (error) {
                if (revision === token) update(error.code ? errorText(error) : ZoiPopText('버블리 목록 확인 실패'));
            } finally {
                endLoading();
                if (revision === token) {
                    optingIn = false;
                    update();
                }
            }
        });

        var limitFormat = /^(?:[1-9][0-9]?|100)$/;

        function checkLimitInsertion(event, text) {
            if (typeof text !== 'string' || typeof limit.selectionStart !== 'number') return;
            var next = limit.value.slice(0, limit.selectionStart) + text + limit.value.slice(limit.selectionEnd);
            if (!/^[0-9]+$/.test(text) || !limitFormat.test(next)) event.preventDefault();
        }

        limit.addEventListener('beforeinput', function (event) {
            if (event.data) checkLimitInsertion(event, event.data);
        });

        limit.addEventListener('paste', function (event) {
            if (event.clipboardData) checkLimitInsertion(event, event.clipboardData.getData('text/plain'));
        });

        limit.addEventListener('input', function () {
            // Deleting the whole value is allowed while editing. Only an integer can be saved.
            if (limit.value === '' || limitFormat.test(limit.value)) limitDraft = limit.value;
            else limit.value = limitDraft;
        });

        limit.addEventListener('blur', function () {
            var saved = preferences();
            var previous = dailyLimit(saved);
            var value = limitFormat.test(limit.value) ? Number(limit.value) : previous;
            var message;
            if (!limit.disabled && sameScope() && wf.state === limitSave && key === limitKey && value !== previous) {
                var all = wf.state.communityAI;
                var pref = createPreferences();
                var oldLimit = pref.limit;
                pref.limit = value;
                if (!fits()) {
                    if (!all) delete wf.state.communityAI;
                    else if (!saved) delete all[key];
                    else if (oldLimit === undefined) delete pref.limit;
                    else pref.limit = oldLimit;
                    message = errorText({ code: 'storage' });
                }
            }
            limit.value = limitDraft = String(dailyLimit(preferences()));
            update(message);
        });

        limit.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                limit.blur();
            }
        });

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

        function observe(entries, minute) {
            var pref = setting();
            if (!pref || !sameScope()) return;
            var store = wf.state.community;
            var backlog = pref.queue || (pref.queue = []);
            var cursors = pref.cursors || (pref.cursors = {});
            var overflow = false;
            var newestQueued = null;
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
                            tags: clip(feed.publicTags, 120), photo: !!feed.photo, fallback: false };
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
                        if (feed.ticks > 0 && (!newestQueued || feed.ticks > newestQueued.ticks)) newestQueued = feed;
                    }
                    last = cursors[author] = cursor(feed);
                }
            });
            if (!pref.fandomClock && newestQueued && Number.isSafeInteger(minute)) {
                pref.fandomClock = { ticks: newestQueued.ticks, gameMinute: minute };
                if (!fits()) delete pref.fandomClock;
            }
            update(overflow ? ZoiPopText('AI 대기열에 공간이 부족해 일부 글은 다음 확인 때 다시 읽습니다.') : undefined);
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
            var pref = job.approval.pref;
            if (job.records.some(function (item, i) {
                return item.event && eventSource(item) !== job.sources[i];
            })) return false;
            var previousTable = wf.state.fandom;
            var table = previousTable || (wf.state.fandom = {});
            var old = table[key];
            var backlog = pref.queue;
            var index = 0;
            var previous = job.sources.map(function (source, i) {
                var old = { posts: source.posts, standardPosts: source.standardPosts, pendingAI: source.pendingAI };
                if (!source.standardPosts) source.standardPosts = source.posts;
                if (job.records[i].event) delete source.pendingAI;
                source.posts = job.items[i].posts.map(function (post) {
                    var reaction = Object.assign({}, post, slots[index], { text: lines[index], ai: true });
                    index++;
                    delete reaction.name;
                    delete reaction.handle;
                    delete reaction.fan;
                    delete reaction.replyTo;
                    return reaction;
                });
                return old;
            });
            pref.queue = backlog.filter(function (item) { return job.records.indexOf(item) < 0; });
            table[key] = job.plan.state;
            if (fits()) return true;
            pref.queue = backlog;
            if (!previousTable) delete wf.state.fandom;
            else if (old !== undefined) table[key] = old;
            else delete table[key];
            job.sources.forEach(function (source, i) {
                source.posts = previous[i].posts;
                if (previous[i].standardPosts) source.standardPosts = previous[i].standardPosts;
                else delete source.standardPosts;
                if (previous[i].pendingAI) source.pendingAI = true;
            });
            return false;
        }

        function finish(job, error) {
            if (active !== job) return;
            active = null;
            setGenerationLoading(null);
            if (error) {
                markFallback(job.records);
                noteUsage(error.usage);
                if (['network', 'connection_code', 'origin'].indexOf(error.code) >= 0) connectionError(error);
                if (['cli_missing', 'login', 'model', 'quota'].indexOf(error.code) >= 0) {
                    generationBlocked = true;
                    connectionMessage = errorText(error);
                }
            }
            update(error ? errorText(error) : ZoiPopText('AI 반응 생성 완료'));
            redraw();
            if (!error && startBatch(job.approval)) return;
            if (connected && !generationBlocked) refreshUsage();
        }

        function approvalIsCurrent(approval) {
            return sameScope() && approval.save === wf.state && approval.pref === setting();
        }

        async function readContext(job) {
            var team = api.activeTeam;
            var profile = job.approval.save.profile || {};
            var names = team && team.memberNames || {};
            var fandomNames = profile.fandomNames || {};
            var savedPositions = profile.positions || {};
            var group = team && team.teamName !== ZoiPopText('팀 이름 미설정') ? team.teamName : '';
            if (team && typeof team.customName === 'string') group = team.customName;
            job.group = clip(group, 40);
            job.fandom = team ? clip(fandomNames[team.careerId + ':' + team.teamId], 10) : '';
            job.leader = team ? job.ids.indexOf(team.leaderId) : -1;
            job.members = await Promise.all(job.ids.map(async function (id, index) {
                var name = clip(names[id], 40);
                var position = savedPositions[id];
                if (!name) {
                    var info = await api.cli('entity.get_character_info', { entity_id: id }).catch(function () { return null; });
                    name = clip(info && info.name, 40);
                }
                var member = { name: name || ZoiPopText('멤버') + (index + 1) };
                if (positions.indexOf(position) >= 0) member.position = position;
                return member;
            }));
        }

        async function start(job) {
            try {
                setGenerationLoading({
                    message: ZoiPopText('AI 반응 생성 중…') + ' (' +
                        ZoiPopText('소식 수: ') + job.items.length + ', ' +
                        ZoiPopText('리액션 요청 수: ') + job.posts.length + ')',
                    cancelLabel: ZoiPopText('생성 취소'),
                    cancel: cancelGeneration
                });
                update('');
                redraw();
                await readContext(job);
                if (active !== job) return;
                if (!approvalIsCurrent(job.approval)) {
                    cancelActive('');
                    return;
                }
                if (!connected || generationBlocked || checking || connectionKey !== job.approval.connectionKey) {
                    markFallback(job.records);
                    cancelActive(connectionMessage);
                    return;
                }
                job.plan = ZoiPopFandom.plan(job, (wf.state.fandom || {})[key]);
                var reply = await localRequest('generate', {
                    requestId: job.id, reactionCount: job.posts.length, dailyLimit: dailyLimit(job.approval.pref),
                    language: ZoiPopI18n.isEnglish ? 'en' : 'ko', batch: job.plan.batch
                }, job.approval.connectionKey, 620000, job);
                if (active !== job) return;
                if (!approvalIsCurrent(job.approval)) {
                    cancelActive('');
                    return;
                }
                var lines = reply.requestId === job.id && readLines(reply, job.posts.length, job.items);
                noteUsage(reply.usage);
                var slots = lines && ZoiPopFandom.resolve(job.plan, reply.newFans, key);
                if (!slots) throw { code: 'invalid_output' };
                if (!commit(job, lines, slots)) throw { code: 'storage' };
                finish(job);
            } catch (error) {
                if (active !== job) return;
                if (!approvalIsCurrent(job.approval)) {
                    cancelActive('');
                    return;
                }
                if (error && error.code === 'network' && job.xhr) {
                    localRequest('cancel', { requestId: job.id }, job.approval.connectionKey, 5000).catch(function () {});
                }
                finish(job, error || new Error('AI generation failed'));
            } finally {
                if (active === job) {
                    active = null;
                    setGenerationLoading(null);
                }
            }
        }

        function startBatch(approval) {
            if (loading || optingIn || active || cancellation || checking || !connected ||
                generationBlocked || !approval.records.size || connectionKey !== approval.connectionKey ||
                !approvalIsCurrent(approval)) return;
            if (atDailyLimit(approval.pref)) {
                markFallback(approval.records);
                update(errorText({ code: 'daily_limit' }));
                redraw();
                return;
            }
            var ids = roster(actor);
            var store = wf.state.community || {};
            var job = {
                id: 'timeline_' + Date.now() + '_' + Math.floor(Math.random() * 1000000),
                approval: approval,
                ids: ids, posts: [], items: [], records: [], sources: [],
                clockAnchor: approval.pref.fandomClock,
                gameMinute: currentMinute()
            };
            var records = queue(approval.pref).filter(function (item) { return approval.records.has(item); })
                .map(function (item) {
                    var source = item.event ? eventSource(item) : (store[item.author] || []).find(function (group) {
                        return group.id === item.id;
                    });
                    return { item: item, source: source };
                }).filter(function (entry) { return entry.source && entry.source.posts.length; })
                .sort(function (a, b) {
                    return a.source.posts[0].minute - b.source.posts[0].minute ||
                        (a.item.ticks || 0) - (b.item.ticks || 0);
                });
            if (!job.clockAnchor) {
                // Older queues lack a clock anchor. Their first standard reaction carries the source minute.
                for (var n = records.length - 1; n >= 0; n--) {
                    var record = records[n].item;
                    var group = records[n].source;
                    if (record.event || !(record.ticks > 0)) continue;
                    var minute = Math.min.apply(null, group.posts.map(function (post) { return post.minute; }));
                    if (!Number.isSafeInteger(minute)) continue;
                    job.clockAnchor = { ticks: record.ticks, gameMinute: minute };
                    break;
                }
            }
            for (var i = 0; i < records.length; i++) {
                var item = records[i].item;
                var source = records[i].source;
                if (!item.event && ids.indexOf(item.author) < 0) continue;
                var posts = item.event ? eventPosts(source) :
                    source.posts.slice().sort(function (a, b) { return a.minute - b.minute; });
                if (job.posts.length + posts.length > BATCH_LIMIT) break;
                var context = item.event ? {
                    author: source.memberIds.length === 1 && ids.indexOf(source.memberIds[0]) >= 0 ? source.memberIds[0] : null,
                    text: clip(source.quote, 600), ticks: source.ticks || 0, tags: '', photo: false, topic: eventTopics[item.event]
                } : {};
                job.items.push(Object.assign({}, item, context, { posts: posts, gameMinute: posts[0].minute }));
                job.posts = job.posts.concat(posts);
                job.records.push(item);
                job.sources.push(source);
            }
            if (!job.items.length) return;
            job.records.forEach(function (item) { approval.records.delete(item); });
            active = job;
            start(job);
            return true;
        }

        retry.addEventListener('click', function () {
            var pref = setting();
            if (!sameScope() || retryDisabledReason(pref, queue(pref))) return;
            if (!connected || generationBlocked) {
                markFallback(queue(pref));
                showOptions(true);
                update(connectionMessage || ZoiPopText('먼저 로컬 Python에 연결하세요.'));
                redraw();
                return;
            }
            startBatch({ save: wf.state, pref: pref, connectionKey: connectionKey, records: new Set(queue(pref)) });
        });

        update();
        return {
            enabled: function (id) { return id === actor && !!setting(); },
            hasQueued: function () { return queue(setting()).length > 0; },
            busy: function () { return !!(loading || optingIn || active || cancellation); },
            showsFallback: function (author, id) {
                return queue(setting()).some(function (item) {
                    return item.author === author && item.id === id && allowedFallback(item) &&
                        (!active || active.records.indexOf(item) < 0);
                });
            },
            selectionChanged: selectionChanged,
            observe: observe, members: members, setting: setting, keeps: keeps, needsScan: needsScan,
            scanCandidates: scanCandidates,
            updateQueue: function () { update(); },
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
                        var retained = queue(pref).filter(function (item) {
                            return item.event ? !!eventSource(item) : ids.indexOf(item.author) >= 0;
                        });
                        if (retained.length !== queue(pref).length) {
                            pref.queue = retained;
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
