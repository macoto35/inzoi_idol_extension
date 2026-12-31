window.ZoiPopAI = (function () {
    'use strict';

    function clip(value, limit) {
        if (typeof value !== 'string') return '';
        var chars = Array.from(value.replace(/\s+/g, ' ').trim());
        return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
    }

    function readLines(reply, count, items) {
        if (!Array.isArray(reply.reactions) || reply.reactions.length !== count) return null;
        var lines = [];
        for (var i = 0; i < count; i++) {
            var value = reply.reactions[i];
            if (typeof value !== 'string') return null;
            var line = value.trim();
            if (!line || line.length > 140 || /[\r\n]/.test(line)) return null;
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
        var button = main.querySelector('.timeline-toggle');
        var options = main.querySelector('.timeline-options');
        var enable = options.querySelector('.timeline-enable');
        var status = main.querySelector('.timeline-status');
        var actor, key, jobs = [], revision = 0, loading = true;
        var lastMessage = '';

        function teamKey(id) {
            var team = api.activeTeam;
            return team ? 'team_' + team.careerId + '_' + team.teamId : 'solo_' + id;
        }
        function roster(id) {
            var team = api.activeTeam;
            return [id].concat(team ? team.ids : []).filter(function (value, i, list) {
                return value > 0 && list.indexOf(value) === i;
            }).sort(function (a, b) { return a - b; });
        }
        function setting() {
            return actor && wf.state.communityAI && wf.state.communityAI[key];
        }
        function members(id) {
            return id === actor && setting() ? roster(id) : [id];
        }

        var code = main.querySelector('.local-code');
        var connect = main.querySelector('.local-connect');
        var connectionKey = '';

        function localRequest(path, data, key, timeout, job) {
            return new Promise(function (resolve, reject) {
                var xhr = new XMLHttpRequest();
                if (job) job.xhr = xhr;
                xhr.open('POST', 'http://127.0.0.1:18765/' + path, true);
                xhr.timeout = timeout;
                xhr.setRequestHeader('Content-Type', 'application/json');
                xhr.setRequestHeader('X-ZoiPop-Key', key);
                xhr.onload = function () {
                    try {
                        var reply = JSON.parse(xhr.responseText);
                        if (xhr.status !== 200) throw new Error(reply.error || 'HTTP ' + xhr.status);
                        resolve(reply);
                    } catch (error) { reject(error); }
                };
                xhr.onerror = xhr.ontimeout = xhr.onabort = function () {
                    reject(new Error('Local Python connection unavailable'));
                };
                xhr.send(JSON.stringify(data));
            });
        }

        connect.addEventListener('click', async function () {
            var key = code.value.trim();
            if (!key) return;
            connect.disabled = true;
            try {
                await localRequest('usage', {}, key, 5000);
                connectionKey = key;
                code.value = '';
                update(ZoiPopText('로컬 연결 성공 (XHR)'));
                refreshUsage();
            } catch (error) {
                update(error.message);
            } finally {
                connect.disabled = false;
            }
        });

        var usage = main.querySelector('.ai-usage');
        var detail = main.querySelector('.usage-detail');
        async function refreshUsage() {
            var data = {};
            if (!connectionKey) {
                usage.textContent = 'Codex';
                return;
            }
            try {
                data = await localRequest('usage', {}, connectionKey, 5000);
            } catch (error) {
                usage.textContent = ZoiPopText('요청 기록 조회 실패');
                return;
            }
            var d = new Date();
            var day = [d.getFullYear(), ('0' + (d.getMonth() + 1)).slice(-2), ('0' + d.getDate()).slice(-2)].join('-');
            var en = ZoiPopI18n.isEnglish;
            usage.textContent = (en ? 'Codex · Today ' : 'Codex · 오늘 ') + (data.day === day ? data.today : 0)
                + (en ? ' · Total ' : '회 · 누적 ') + (data.total || 0) + (en ? '' : '회');
            detail.textContent = (en ? 'Latest watcher session ' : '최근 감시기 세션 ') + (data.session || 0)
                + (en ? ' · Total failures ' : ' · 누적 실패 ') + (data.failed || 0)
                + (en ? '\nPosts / reactions ' : '\n누적 처리 글 / 반응 ') + (data.posts || 0) + ' / ' + (data.reactions || 0)
                + (data.history || []).map(function (h) {
                    return '\n' + h.time + ' · ' + h.posts + ' → ' + h.reactions + ' '
                        + (h.status === 'ok' ? '✓' : h.status === 'pending' ? '…' : '×');
                }).join('');
        }
        usage.addEventListener('click', function () {
            detail.style.display = detail.style.display === 'none' ? 'block' : 'none';
            refreshUsage();
        });

        function update(message) {
            var on = !!setting();
            button.textContent = on ? ZoiPopText('팀 AI ON') : 'AI OFF';
            button.setAttribute('aria-pressed', String(on));
            button.disabled = loading || !actor;
            if (message !== undefined) lastMessage = message;
            var job = jobs[0];
            var text = lastMessage;
            if (job) {
                text = ZoiPopText('AI 반응 생성 중…') + ' (' +
                    ZoiPopText('글 수: ') + job.items.length + ', ' +
                    ZoiPopText('리액션 요청 수: ') + job.posts.length + ')';
            }
            if (status.textContent !== text) status.textContent = text;
        }

        function cancelRequest(job) {
            if (!job.xhr) return;
            job.xhr.abort();
            localRequest('cancel', { requestId: job.id }, job.connectionKey, 5000).catch(function () {});
        }

        function cancel() {
            revision++;
            if (jobs.length) cancelRequest(jobs[0]);
            jobs = [];
            options.style.display = 'none';
            update('');
        }

        button.addEventListener('click', function () {
            if (button.disabled) return;
            if (setting()) {
                delete wf.state.communityAI[key];
                cancel();
                redraw();
                return;
            }
            options.style.display = options.style.display === 'none' ? 'block' : 'none';
        });

        enable.addEventListener('click', async function () {
            if (loading || !actor || actor !== api.currentId || setting()) return;
            if (!connectionKey) {
                update(ZoiPopText('먼저 로컬 Python에 연결하세요.'));
                return;
            }
            var token = ++revision;
            var id = actor;
            enable.disabled = button.disabled = true;
            try {
                // Establish a fresh boundary so opting in never sends a backlog.
                var ids = roster(id), cursors = {};
                for (var i = 0; i < ids.length; i++) {
                    var data = await readFeeds(ids[i]);
                    if (revision !== token || id !== api.currentId || key !== teamKey(id)) return;
                    cursors[ids[i]] = cursor(data.feeds[0]);
                }
                var prefs = wf.state.communityAI || (wf.state.communityAI = {});
                prefs[key] = { cursors: cursors };
                if (!fits()) {
                    delete prefs[key];
                    update(ZoiPopText('저장 공간이 부족해 새 글을 저장하지 못했어요.'));
                    return;
                }
                options.style.display = 'none';
                redraw();
                update(ZoiPopText('다음 버블리 글부터 AI 반응을 생성합니다.'));
            } catch (error) {
                if (revision === token) update(ZoiPopText('버블리 목록 확인 실패'));
            } finally {
                if (revision === token) enable.disabled = false;
            }
        });

        // Keep fallback data in the save, then reveal the cards after the request finishes.
        function finish(job, lines, errorMessage, slots) {
            if (jobs[0] !== job) return;
            if (lines) {
                var table = wf.state.fandom || (wf.state.fandom = {});
                var old = table[key];
                var before = job.posts.map(function (post) { return Object.assign({}, post); });
                job.posts.forEach(function (post, i) {
                    Object.assign(post, slots[i], { text: lines[i], ai: true });
                });
                table[key] = job.plan.state;
                if (!fits()) {
                    if (old) table[key] = old;
                    else delete table[key];
                    job.posts.forEach(function (post, i) {
                        delete post.fan; delete post.replyTo; delete post.ai;
                        Object.assign(post, before[i]);
                    });
                    lines = null;
                }
            }
            refreshUsage();
            jobs.shift();
            if (errorMessage) {
                jobs = [];
                cancelRequest(job);
            }
            var message = lines ? ZoiPopText('AI 반응 생성 완료') :
                ZoiPopText('AI 응답을 받지 못해 기본 반응을 표시합니다.');
            update(errorMessage ? message + ' ' + errorMessage : message);
            redraw();
            if (jobs.length) start(jobs[0]);
        }

        async function start(job) {
            if (!setting()) return finish(job, null, false);
            job.connectionKey = connectionKey;
            try {
                job.plan = ZoiPopFandom.plan(job, (wf.state.fandom || {})[key]);
                var reply = await localRequest('generate', {
                    requestId: job.id, reactionCount: job.posts.length,
                    language: ZoiPopI18n.isEnglish ? 'en' : 'ko', batch: job.plan.batch
                }, job.connectionKey, 620000, job);
                var lines = reply.requestId === job.id && readLines(reply, job.posts.length, job.items);
                var slots = lines && ZoiPopFandom.resolve(job.plan, reply.newFans);
                finish(job, slots ? lines : null, false, slots);
            } catch (error) {
                if (jobs[0] !== job) return;
                console.warn('[ZoiPop] ' + error.message);
                finish(job, null, error.message);
            }
        }

        function observe(entries) {
            var pref = setting();
            if (!pref || key !== teamKey(actor)) return;
            var team = api.activeTeam || {}, names = team.memberNames || {};
            var ids = roster(actor);
            var job = {
                id: 'timeline_' + Date.now() + '_' + Math.floor(Math.random() * 1000000),
                group: clip(team.teamName, 40), ids: ids, posts: [], items: [],
                members: ids.map(function (id, i) {
                    return { name: clip(names[id], 40) || ZoiPopText('멤버') + (i + 1) };
                })
            };
            entries.forEach(function (entry) {
                var id = entry.id, feeds = entry.feeds, last = pref.cursors[id];
                if (!last) {
                    // On migration or joining a team, never send an existing backlog.
                    pref.cursors[id] = cursor(feeds[0]);
                    return;
                }
                if (!feeds.length || !newer(feeds[0], last)) return;
                feeds.forEach(function (feed, i) {
                    if (!newer(feed, last) || !feed.publicText ||
                        entry.before.some(function (g) { return g.id === feed.id; })) return;
                    var group = entry.groups.find(function (g) { return g.id === feed.id; });
                    if (!group || !group.posts.length) return;
                    job.items.push({ author: id, ticks: feed.ticks, order: i, text: clip(feed.publicText, 600),
                        topic: clip(feed.topic && feed.topic.id, 40) || 'update',
                        tags: clip(feed.publicTags, 120), photo: !!feed.photo,
                        posts: group.posts.slice().sort(function (a, b) { return a.minute - b.minute; }) });
                });
                pref.cursors[id] = cursor(feeds[0]);
            });
            if (!job.items.length || !connectionKey) return;
            job.items.sort(function (a, b) { return a.ticks - b.ticks || b.order - a.order; });
            job.items.forEach(function (item) { job.posts = job.posts.concat(item.posts); });
            jobs.push(job);
            update();
            if (jobs.length === 1) start(job);
        }

        update();
        return {
            enabled: function (id) { return id === actor && !!setting(); },
            isPending: function (post) {
                return jobs.some(function (job) { return job.posts.indexOf(post) !== -1; });
            },
            observe: observe, members: members, setting: setting,
            loading: function () {
                revision++;
                loading = true;
                options.style.display = 'none';
                enable.disabled = false;
                update();
            },
            bind: function (id) {
                var next = teamKey(id);
                if (key !== next) cancel();
                actor = id;
                key = next;
                var prefs = wf.state.communityAI;
                if (id && prefs) {
                    roster(id).forEach(function (member) {
                        var old = prefs[member];
                        if (!old || !old.cursor) return;
                        if (!prefs[key]) prefs[key] = { cursors: {} };
                        prefs[key].cursors[member] = old.cursor;
                        delete prefs[member];
                    });
                }
                update();
            },
            ready: function () {
                refreshUsage();
                loading = false;
                button.disabled = !actor;
            },
            reset: function () {
                actor = null;
                cancel();
            }
        };
    }

    return { mount: mount };
})();
