// The phone view survives hiding. Keep the clock independent of the selected tab.
window.createZoiPopSales = function (api, onChange) {
    'use strict';

    var maxItems = 20;
    var categories = {
        album:      { name: ZoiPopText('앨범'), fixed: 25, all: true },
        lightstick: { name: ZoiPopText('응원봉'), fixed: 50, all: true, permanent: true },
        photocard:  { name: ZoiPopText('포토카드'), unit: 2 },
        doll:       { name: ZoiPopText('아이돌 인형'), unit: 4 },
        other:      { name: ZoiPopText('기타 굿즈'), custom: true }
    };
    var hours = [8, 10, 12, 14, 16];
    var firstChance = { 1: 45, 2: 20, 3: 5 };
    var rankBonus = { S: 15, A: 8, B: 3, C: 0, F: -8 };
    var increase = 5;
    var duration = 72 * 60;
    var now = 0;
    var running = false;
    var settling = null;
    var lastStamp = 0;
    var lastEventStamp = 0;
    var previousError = '';
    // Do not persist transient membership data alongside the registration snapshot.
    var latestRosters = {};
    var latestFandom = {};

    function state() {
        if (!wf.state.goods) wf.state.goods = { items: [], emotions: {} };
        return wf.state.goods;
    }

    function price(category, count, input) {
        var rule = categories[category];
        if (!rule || !count || count > 5) return 0;
        if (rule.custom) {
            if (!/^[0-9]+$/.test(input) || +input < 1 || +input > 50) return 0;
            return count * Number(input);
        }
        return rule.fixed || count * rule.unit;
    }

    function sameTeam(item, team) {
        return team && item.careerId === team.careerId && item.teamId === team.teamId;
    }

    function teamItems(team) {
        return state().items.filter(function (item) { return sameTeam(item, team); });
    }

    function recipients(item, ids) {
        return item.memberIds.filter(function (id) { return ids.indexOf(id) !== -1; });
    }

    function minutes(clock) {
        var value = clock.day * 1440 + clock.hour * 60 + Number(clock.minute);
        if (!Number.isSafeInteger(value)) throw new Error(ZoiPopText('게임 시간을 확인할 수 없습니다.'));
        return value;
    }

    // Absolute slot numbers let us catch up after fast-forward without replaying a sale.
    function lastSlot(time) {
        var day = Math.floor(time / 1440);
        var index = hours.filter(function (hour) { return hour * 60 <= time - day * 1440; }).length;
        return day * hours.length + index - 1;
    }

    function slotMinute(slot) {
        var day = Math.floor(slot / hours.length);
        return day * 1440 + hours[slot - day * hours.length] * 60;
    }

    function fandomMetrics(ids, members) {
        var followers = 0;
        var posts = [];
        members.forEach(function (member, index) {
            if (!member) return;
            var count = member.SNSFollowerCount;
            if (count == null) count = member.sNSFollowerCount;
            if (count == null) count = member.snsFollowerCount;
            if (count == null) count = member.FameFollower;
            if (count == null) count = member.fameFollower;
            count = Number(count);
            if (Number.isFinite(count) && count > 0) followers += count;
            var feeds = member.MyFeeds || member.myFeeds;
            if (!Array.isArray(feeds)) return;
            feeds.forEach(function (feed) {
                if (!feed || !(Number(feed.Id || feed.iD || feed.id) > 0)) return;
                var author = api.idValue(feed.EntityId || feed.entityId);
                if (author > 0 && author !== ids[index]) return;
                var minute = Number(feed.CreatedTicks || feed.createdTicks) / 600000000;
                if (Number.isFinite(minute) && minute > 0) posts.push(minute);
            });
        });
        var average = followers / members.length;
        return { ids: ids.slice(), followers: average >= 5000 ? 3 : average >= 1000 ? 2 : average >= 100 ? 1 : 0,
            posts: posts };
    }

    function currentFandom(team) {
        var metrics = latestFandom[team.careerId + '_' + team.teamId];
        return metrics && metrics.ids.length === team.ids.length && metrics.ids.every(function (id) {
            return team.ids.indexOf(id) >= 0;
        }) ? metrics : null;
    }

    function bonusAt(metrics, minute) {
        // Unknown timestamp epochs and future posts cannot boost a historical sale slot.
        var activity = metrics.posts.some(function (post) { return post <= minute && minute - post <= 3 * 1440; }) ? 2 : 0;
        return { followers: metrics.followers, activity: activity, total: metrics.followers + activity };
    }

    function notifyEvent(type, ...args) {
        var events = window.ZoiPopCommunityEvents;
        if (!events || !events[type]) return;
        try {
            events[type](...args);
        } catch (error) {
            console.warn('[ZoiPop] 굿즈 팬 커뮤 기록 실패', error);
        }
    }

    async function register(team, draft) {
        var store = state();
        var actor = await api.getPossessedEntityId();
        var live = await api.readTeamInfo(actor);
        if (store !== state() || actor !== api.currentId || !sameTeam(team, live) ||
            live.ids.length !== team.ids.length || team.ids.some(function (id) { return live.ids.indexOf(id) < 0; })) {
            throw new Error(ZoiPopText('팀 정보가 변경되었습니다. 목록으로 돌아가 다시 등록해 주세요.'));
        }
        if (live.ids.some(function (id, index) {
            return !Number.isSafeInteger(id) || id <= 0 || live.ids.indexOf(id) !== index;
        })) throw new Error(ZoiPopText('멤버 정보를 확인할 수 없습니다. 다시 불러와 주세요.'));
        var rule = categories[draft.category];
        var selected = rule.all ? live.ids.slice() : live.ids.filter(function (id) { return draft.ids.indexOf(id) >= 0; });
        var amount = price(draft.category, selected.length, draft.input);
        if (!amount) throw new Error(ZoiPopText('가격과 적용 멤버를 확인해 주세요.'));
        var registered = minutes(await api.cli('environment.get_time'));
        if (actor !== await api.getPossessedEntityId()) throw new Error(ZoiPopText('조이가 변경되어 등록을 취소했습니다.'));
        if (store !== state()) throw new Error(ZoiPopText('저장 파일이 변경되었습니다.'));
        if (teamItems(team).length >= maxItems) {
            throw new Error(ZoiPopText('굿즈는 최대 ') + maxItems + ZoiPopText('개까지 등록할 수 있습니다. 기존 굿즈를 삭제해 주세요.'));
        }
        now = registered;
        lastEventStamp = Math.max(Date.now(), lastEventStamp + 1);
        var item = {
            eventId: 'goods_' + lastEventStamp,
            title: draft.title, category: draft.category, imageFile: draft.imageFile,
            careerId: team.careerId, teamId: team.teamId, memberIds: selected, price: amount,
            registered: registered, expires: rule.permanent ? null : registered + duration,
            lastSlot: lastSlot(registered - 1), sold: 0
        };
        store.items.unshift(item);
        // Leave space for emotion timers under the SDK's 1 MiB save limit.
        if (encodeURIComponent(JSON.stringify(wf.state)).replace(/%../g, '.').length > 990000) {
            store.items.shift();
            throw new Error(ZoiPopText('저장 공간이 부족합니다. 종료된 상품을 삭제해 주세요.'));
        }
        notifyEvent('release', item, live);
    }

    async function roster(item, cache) {
        if (cache[item.careerId] === undefined) {
            var career = await api.cli('entity.reflect', { entity_id: item.careerId });
            cache[item.careerId] = api.teamEntries(career) || null;
        }
        var entries = cache[item.careerId];
        if (!entries) return null;
        for (var i = 0; i < entries.length; i++) {
            var team = entries[i];
            if (!team || api.idValue(team.teamId === undefined ? team.TeamId : team.teamId) !== item.teamId) continue;
            if (team.bDisbanded || team.disbanded || team.Disbanded) {
                item.ended = true;
                return [];
            }
            var ids = team.memberIds || team.MemberIds;
            return ids && { ids: ids.map(api.idValue), records: team.performanceRecords || team.PerformanceRecords };
        }
        // The career may remove the team row entirely after disbanding.
        item.ended = true;
        return [];
    }

    // Only older saves have forced emotion overrides. New buffs expire in-game.
    async function expireEmotions(store) {
        var ids = Object.keys(store.emotions);
        for (var i = 0; i < ids.length && store === state(); i++) {
            var id = ids[i];
            if (store.emotions[id] > now) continue;
            try {
                var current = await api.cli('emotion.get_current', { entity_id: id });
                if (store !== state()) return;
                if (current.emotion_type === 'Excited' && Number(current.level) === 1) {
                    await api.cli('emotion.set', { entity_id: id, type: 'Normal' });
                }
                delete store.emotions[id];
            } catch (error) {
                console.warn('[ZoiPop] 감정 해제 실패', id, error);
                store.emotions[id] = now + 5;
            }
        }
    }

    // ReasonTextId belongs to a shared table row. Give each title a stable,
    // selector-safe ID so another product cannot change its active description.
    var registeredBuffs = {};
    async function saleBuffId(title) {
        var id = 'ZoiPop_6F460B94_Goods_';
        for (var i = 0; i < title.length; i++) {
            id += ('0000' + title.charCodeAt(i).toString(16)).slice(-4);
        }
        if (registeredBuffs[id]) return id;
        var row = {
            ID: id,
            BuffBasicInfo: {
                IsEssential: true, duration: 60, EmotionId: 'Excited', EmotionValue: 1,
                TagIconId: 'Buff_Icon_Excited'
            },
            BuffDisplayInfo: {
                HiddenFromUI: false,
                DisplayTextId: { ko: 'Oh my goods!', en: 'Oh my goods!' },
                ReasonTextId: {
                    ko: '[굿즈가 팔려서 발생]\r\n[' + title + '] 팬들이 좋아할 생각을 하니 너무 기뻐요.',
                    en: '[From selling merchandise]\r\n[' + title + '] Just thinking about how much the fans will love it makes me so happy.'
                }
            }
        };
        function append() {
            return api.cli('data.patch', {
                method: 'Append', query: 'Buff[Id=' + id + ']', value: JSON.stringify(row)
            });
        }
        // The patch schema can use different casing from the Lua type definitions.
        var corrected = {};
        function correctField(message) {
            var match = /unknown field\s+['"]([\w.]+)['"][\s\S]*?valid fields:\s*\[([^\]]+)\]/i.exec(message);
            if (!match) return false;
            var path = match[1].toLowerCase();
            if (corrected[path]) return false;
            var parts = path.split('.');
            var field = parts.pop();
            var target = row;
            for (var i = 0; i < parts.length; i++) {
                var parent = Object.keys(target).find(function (key) { return key.toLowerCase() === parts[i]; });
                if (!parent || typeof target[parent] !== 'object') return false;
                target = target[parent];
            }
            var current = Object.keys(target).find(function (key) { return key.toLowerCase() === field; });
            var valid = (match[2].match(/\w+/g) || []).find(function (key) { return key.toLowerCase() === field; });
            if (!current || !valid || current === valid) return false;
            corrected[path] = true;
            target[valid] = target[current];
            delete target[current];
            return true;
        }
        var result;
        while (true) {
            try {
                result = await append();
                break;
            } catch (error) {
                if (correctField(api.errorText(error))) continue;
                // A UI reload can leave the runtime row registered.
                var existing = await api.cli('data.table_get', { alias: 'Buff', row: id }).catch(function () { return null; });
                if (!existing || existing._row_name !== id || !existing.buffDisplayInfo ||
                    !existing.buffDisplayInfo.reasonTextId) throw error;
                break;
            }
        }
        if (result && result.text_warnings && result.text_warnings.length) {
            throw new Error(ZoiPopText('굿즈 감정 문구 등록 실패'));
        }
        registeredBuffs[id] = true;
        return id;
    }

    async function applySaleBuff(store, item, ids) {
        var failures = [];
        var buffId;
        try {
            buffId = await saleBuffId(item.title);
        } catch (error) {
            item.effectWarning = ZoiPopText('굿즈 감정 등록 실패 · ') + api.errorText(error);
            console.warn('[ZoiPop] 굿즈 감정 등록 실패', error);
            return;
        }
        if (store !== state()) return;
        if (!store.saleBuffs) store.saleBuffs = {};
        for (var i = 0; i < ids.length && store === state(); i++) {
            try {
                var previous = store.saleBuffs[ids[i]];
                await api.cli('buff.add', {
                    entity_id: ids[i],
                    buff_id: buffId,
                    duration_minutes: 60
                });
                store.saleBuffs[ids[i]] = { id: buffId, expires: now + 60 };
                // Keep only the latest sale's reason. Never remove game-owned buffs.
                if (previous && previous.id !== buffId && previous.expires > now &&
                    /^ZoiPop_6F460B94_Goods_[0-9a-f]+$/.test(previous.id) && store === state()) {
                    await api.cli('buff.remove', { entity_id: ids[i], buff_id: previous.id })
                        .catch(function (e) { console.warn('[ZoiPop] 이전 굿즈 버프 해제 실패', e); });
                }
            } catch (error) {
                failures.push(api.errorText(error));
                console.warn('[ZoiPop] 판매 버프 적용 실패', ids[i], error);
            }
        }
        if (store !== state()) return;
        item.effectWarning = failures.length ? ZoiPopText('감정 적용 실패 ') + failures.length + ZoiPopText('명 · ') + failures[0] : '';
    }

    // Probe without a monetary amount. Never switch payment routes after dispatch.
    async function paymentRoute(actor, ids) {
        var probe = 'sale_' + actor + '_' + Date.now() + '_probe';
        try {
            if (await api.sendRequest(probe, 1800) === probe + '_ready') return 'lua';
        } catch (error) {
            console.warn('[ZoiPop] 정산 Lua 연결 확인 실패', error);
        }
        var household = await api.cli('household.get_members');
        var members = household.members.map(function (member) { return api.idValue(member.entity_id); });
        if (members.indexOf(actor) < 0 || !ids.every(function (id) { return members.indexOf(id) >= 0; })) {
            throw new Error(ZoiPopText('다른 가구 멤버가 있어 정산용 Lua가 필요합니다. 지급하지 않았습니다.'));
        }
        return 'household';
    }

    function recordSale(store, slot, price) {
        var day = Math.floor(slot / hours.length);
        if (!store.dailySales) store.dailySales = {};
        var total = store.dailySales[day] || { count: 0, amount: 0 };
        total.count++;
        total.amount += price;
        store.dailySales[day] = total;
    }

    var retryReportAt = 0;
    function formatReport(count, amount) {
        return ZoiPopText('총 ') + count + ZoiPopText('개 판매  +M̶ ') + amount;
    }

    function latestReport() {
        var report = wf.state.goods && wf.state.goods.latestReport;
        if (!report) return '';
        if (typeof report === 'string') {
            // Older saves stored a formatted Korean report.
            var match = /^총 (\d+)개 판매  \+M̶ (.+)$/.exec(report);
            return match ? formatReport(match[1], match[2]) : report;
        }
        return formatReport(report.count, report.amount);
    }

    async function reportSales(store) {
        if (!store.dailySales) return;
        var count = 0;
        var amount = 0;
        var today = Math.floor(now / 1440);
        // Fold missed days into the next 16:00 report to keep one alert per day.
        if (now % 1440 < hours[hours.length - 1] * 60 || store.lastReportDay === today) return;
        var days = Object.keys(store.dailySales).filter(function (day) { return +day <= today; });
        days.forEach(function (day) {
            count += store.dailySales[day].count;
            amount += store.dailySales[day].amount;
        });
        if (!count) return;
        var summary = formatReport(count, amount);
        store.latestReport = { count: count, amount: amount };
        if (Date.now() < retryReportAt) return;
        var title = days.length === 1 && +days[0] === today ? ZoiPopText('오늘의 굿즈 판매 정산') : ZoiPopText('굿즈 판매 정산');
        try {
            var result = await api.cli('toast.show', {
                message: title + ' · ' + summary, lifetime: 8, immediate: true
            });
            if (result === false) throw new Error(ZoiPopText('toast.show 실패'));
        } catch (error) {
            if (store !== wf.state.goods) return;
            retryReportAt = Date.now() + 15000;
            console.warn('[ZoiPop] 판매 정산 알림 실패', error);
            return;
        }
        if (store !== wf.state.goods) return;
        days.forEach(function (day) { delete store.dailySales[day]; });
        store.lastReportDay = today;
    }

    function finishSlot(item, sale) {
        item.lastSlot = sale.slot;
        delete item.pendingSale;
    }

    async function settle(store, item) {
        if (store !== wf.state.goods || store.items.indexOf(item) < 0) return false;
        var sale = item.pendingSale;
        var ids = sale.ids;
        settling = item;
        try {
            var actor = await api.getPossessedEntityId();
            if (store !== wf.state.goods || store.items.indexOf(item) < 0) return false;
            var route = await paymentRoute(actor, ids);
            var currentActor = await api.getPossessedEntityId();
            if (store !== wf.state.goods || store.items.indexOf(item) < 0) return false;
            if (currentActor !== actor) {
                throw new Error(ZoiPopText('조이 또는 팀이 변경되어 정산을 취소했습니다.'));
            }
            if (route === 'household') {
                // Every recipient shares this household. Credit the total exactly once.
                sale.dispatched = true;
                var result = await api.cli('currency.add_money', { amount: item.price });
                if (result === false) throw new Error(ZoiPopText('굿즈 지급 응답이 실패했습니다.'));
            } else {
                lastStamp = Math.max(Date.now(), lastStamp + 1);
                var token = ['sale', actor, lastStamp, item.price].concat(ids).join('_');
                var reply = await api.sendRequest(token, 4500, function () { sale.dispatched = true; });
                if (reply === token + '_unpaid') {
                    sale.dispatched = false;
                    throw new Error(ZoiPopText('Lua 정산 실패'));
                }
                if (reply !== token + '_toast' && reply !== token + '_sent') {
                    throw new Error(reply === token + '_failed' ? ZoiPopText('Lua 정산 실패') : ZoiPopText('Lua 정산 응답 없음'));
                }
            }
            if (store !== wf.state.goods) return false;
            finishSlot(item, sale);
            item.sold++;
            delete item.warning;
            recordSale(store, sale.slot, item.price);
            notifyEvent('purchase', item, sale.slot, slotMinute(sale.slot), ids);
            await applySaleBuff(store, item, ids);
            return true;
        } catch (error) {
            if (store !== wf.state.goods) return false;
            if (item.pendingSale !== sale) throw error;
            if (sale.dispatched) finishSlot(item, sale);
            item.warning = (sale.dispatched ? ZoiPopText('지급 결과 미확인 · ') : ZoiPopText('지급 대기 · ')) + api.errorText(error);
            console.warn('[ZoiPop] 판매 정산 실패', error);
            return false;
        } finally {
            settling = null;
        }
    }

    async function tick() {
        if (running || !wf.state.goods) return;
        var store = state();
        var active = store.items.some(function (item) {
            return item.pendingSale || (!item.ended && (item.expires === null || now < item.expires || item.lastSlot < lastSlot(item.expires - 1)));
        });
        if (!active && !Object.keys(store.emotions).length &&
            (!store.dailySales || !Object.keys(store.dailySales).length)) return;
        running = true;
        try {
            store.items.forEach(function (item) {
                var pending = item.pendingSale;
                if (pending && pending.dispatched) {
                    // The save captured the request in flight. Its payment may have landed.
                    finishSlot(item, pending);
                    item.warning = ZoiPopText('지급 결과 미확인');
                }
            });
            var clock = await api.cli('environment.get_time');
            if (store !== state()) return;
            now = minutes(clock);
            if (clock.paused) {
                var previewTeam = api.activeTeam;
                if (!previewTeam) return;
                var previewKey = previewTeam.careerId + '_' + previewTeam.teamId;
                if (currentFandom(previewTeam) || !store.items.some(function (item) {
                    return !item.ended && (item.expires === null || now < item.expires) && sameTeam(item, previewTeam);
                })) return;
                var previewStats = await api.teamStats(previewTeam.ids, previewTeam.performanceRecords, api);
                if (store === wf.state.goods && previewTeam === api.activeTeam) {
                    latestFandom[previewKey] = fandomMetrics(previewTeam.ids, previewStats.members);
                }
                return;
            }
            await expireEmotions(store);
            var cache = {};
            var teams = {};
            var items = store.items.slice();
            for (var i = 0; i < items.length && store === state(); i++) {
                var item = items[i];
                if (store.items.indexOf(item) < 0) continue;
                var end = lastSlot(item.expires === null ? now : Math.min(now, item.expires - 1));
                var pending = item.pendingSale;
                if (pending) {
                    if (pending.slot > end || !await settle(store, item)) continue;
                    if (store !== wf.state.goods) break;
                }
                var key = item.careerId + '_' + item.teamId;
                var needsPreview = sameTeam(item, api.activeTeam) && !currentFandom(api.activeTeam) &&
                    (item.expires === null || now < item.expires);
                if (item.ended || (item.lastSlot >= end && !needsPreview)) continue;
                var team;
                try {
                    team = await roster(item, cache);
                } catch (error) {
                    // An unavailable career must not stop other teams' sales.
                    cache[item.careerId] = null;
                    console.warn('[ZoiPop] 판매 팀 조회 실패', error);
                    continue;
                }
                if (!team || item.ended || store !== state() || store.items.indexOf(item) < 0) continue;
                var ids = recipients(item, team.ids);
                latestRosters[key] = team.ids;
                if (!ids.length) {
                    item.lastSlot = end;
                    continue;
                }
                if (!teams[key]) {
                    var calculated = await api.teamStats(team.ids, team.records, api);
                    if (store !== wf.state.goods) break;
                    teams[key] = calculated;
                    latestFandom[key] = fandomMetrics(team.ids, calculated.members);
                }
                var stats = teams[key];
                if (!stats.tier) continue;
                var base = firstChance[stats.tier] + (rankBonus[stats.rank] || 0);
                while (!item.ended && item.lastSlot < end && store === state() && store.items.indexOf(item) >= 0) {
                    var slot = item.lastSlot + 1;
                    var bonus = bonusAt(latestFandom[key], slotMinute(slot));
                    var chance = Math.max(5, Math.min(95, base + (slot % hours.length) * increase + bonus.total));
                    if (Math.random() * 100 >= chance) item.lastSlot = slot;
                    else {
                        item.pendingSale = { slot: slot, ids: ids };
                        if (!await settle(store, item)) break;
                    }
                }
            }
            if (store === state()) await reportSales(store);
            previousError = '';
        } catch (error) {
            if (previousError !== String(error)) console.warn('[ZoiPop] 판매 처리 실패', error);
            previousError = String(error);
        } finally {
            running = false;
            onChange();
        }
    }

    function status(item, team) {
        if (item.ended || (item.expires !== null && now >= item.expires)) return ZoiPopText('판매 종료');
        var ids = latestRosters[item.careerId + '_' + item.teamId] || team.ids;
        if (!recipients(item, ids).length) return ZoiPopText('판매 중단');
        if (item.expires === null) return ZoiPopText('상시 판매');
        var left = item.expires - Math.max(now, item.registered);
        var days = Math.floor(left / 1440);
        return ZoiPopText('판매 중 · ') + (days ? days + ZoiPopText('일 ') : '') + Math.floor(left % 1440 / 60) + ZoiPopText('시간 ') + left % 60 + ZoiPopText('분');
    }

    function schedule() {
        setTimeout(function () {
            tick().then(schedule, schedule);
        }, 3000);
    }
    schedule();
    return {
        reset: function () {
            now = 0;
            retryReportAt = 0;
            latestRosters = {};
            latestFandom = {};
            registeredBuffs = {};
        },
        latestReport: latestReport,
        fandomBonus: function (team) {
            var metrics = currentFandom(team);
            return metrics ? bonusAt(metrics, now) : null;
        },
        maxItems: maxItems, categories: categories, price: price, register: register, status: status, tick: tick,
        disband: function (team) {
            if (!wf.state.goods) return;
            state().items.forEach(function (item) {
                if (sameTeam(item, team)) item.ended = true;
            });
        },
        items: function (team) {
            if (!team) return [];
            latestRosters[team.careerId + '_' + team.teamId] = team.ids;
            return teamItems(team);
        },
        remove: function (item, confirmedPending) {
            var items = state().items;
            var index = items.indexOf(item);
            if (index < 0 || settling === item || (item.pendingSale && item.pendingSale !== confirmedPending)) return false;
            items.splice(index, 1);
            return true;
        }
    };
};
