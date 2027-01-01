window.ZoiPopCommunityEvents = (function () {
    'use strict';

    var storage = window.ZoiPopCommunityStorage;
    var ticksPerMinute = 600000000;
    var meetingTemplates = ['ZoiPop_FanMeeting', 'SocialEvent_Star_FanMeeting'];
    var ceremonyTemplates = ['SocialEvent_Awards', 'SocialEvent_Awards_Normal'];
    var ranks = ['', 'F', 'C', 'B', 'A', 'S'];
    function label(ko, en) {
        return ZoiPopI18n.isEnglish ? en : ko;
    }

    function field(object, name) {
        if (!object || typeof object !== 'object') return;
        var key = name.toLowerCase();
        var actual = Object.keys(object).find(function (candidate) {
            return candidate.replace(/_/g, '').toLowerCase() === key;
        });
        return actual === undefined ? undefined : object[actual];
    }

    function clean(value, limit) {
        if (typeof value !== 'string') return '';
        return Array.from(value.trim()).slice(0, limit).map(function (character) {
            return /^[\uD800-\uDFFF]$/.test(character) ? '\uFFFD' : character;
        }).join('');
    }

    function number(value) {
        if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) {
            var parsed = Number(value);
            if (Number.isFinite(parsed) && Number.isInteger(parsed) && parsed >= 0) return parsed;
        }
        return null;
    }

    function members(ids) {
        return Array.isArray(ids) ? Array.from(new Set(ids.filter(function (id) {
            return Number.isSafeInteger(id) && id > 0;
        }))).sort(function (a, b) { return a - b; }).slice(0, 5) : [];
    }

    function teamName(team) {
        return clean(team.customName, 50) || clean(team.teamName, 50) || label('우리 팀', 'Our team');
    }

    function siteKey(id, city) {
        var value = number(typeof id === 'object' ? field(id, 'Value') : id);
        var district = clean(city || field(id, 'CityId'), 40);
        return value > 0 ? district + ':' + value : '';
    }

    function event(team, subtype, key, minute, ids, title, text, kind, ticks) {
        ids = members(ids);
        if (!ids.length) return null;
        var id = subtype + ':' + key;
        var seed = 0;
        for (var i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) >>> 0;
        var index = seed % 4;
        return {
            id: id, team: storage.teamKey(team), memberIds: ids, ticks: ticks || 0,
            kind: kind || 'game', subtype: subtype, quote: title,
            posts: [{
                name: label(['별빛일기', '오늘도응원', '무대수집가', '덕질한스푼'][index],
                    ['Starlight Diary', 'Front Row Fan', 'Stage Collector', 'Fan Notes'][index]),
                handle: ['@starlightdiary', '@frontrowfan', '@stagecollector', '@fan_notes'][index],
                text: text, minute: minute, likes: seed % 18, replies: seed % 3, shares: seed % 5
            }]
        };
    }

    function performanceResult(team, info, minute, key) {
        var record = info.record;
        var name = clean(field(record, 'PerformanceName'), 70) || label('공연', 'Performance');
        var audience = number(field(record, 'Audience'));
        var rawGrade = field(record, 'Grade');
        var grade = ranks[rawGrade] || String(rawGrade).split('::').pop();
        var details = [teamName(team), name];
        if (audience !== null) details.push(label('관객 ' + audience + '명', 'Audience ' + audience));
        if (ranks.indexOf(grade) > 0) details.push(label(grade + '등급', 'Grade ' + grade));
        var recordedMinute = Math.floor(info.ticks / ticksPerMinute);
        var age = minute - recordedMinute;
        var timestamp = age >= 0 && age <= 30 * 1440 ? recordedMinute : minute;
        return event(team, 'performance', key, timestamp, team.ids, details.join(' · '),
            label('공연 결과 떴다. 오늘 무대 준비하느라 다들 정말 고생했어!',
                'The performance results are in. Our team worked so hard for this stage!'),
            'game', info.ticks);
    }

    function observeTeam(team, minute, entry, changes, groups) {
        var prev = entry.team || {};
        var snapshot = Object.assign({}, prev);
        var name = teamName(team);
        var ids = members(team.ids);
        var customName = typeof team.customName === 'string' ? clean(team.customName, 50) : null;
        var stage = team.stageEvent === undefined && team.rabbitHoleStage === undefined ? null :
            siteKey(team.stageEvent) || (/^(?!None$).+/i.test(team.rabbitHoleStage || '')
                ? 'rabbit:' + clean(team.rabbitHoleStage, 80) : '');
        if (customName !== null) {
            snapshot.name = customName;
            if (typeof prev.name === 'string' && prev.name !== customName) {
                snapshot.nameChange = (number(prev.nameChange) || 0) + 1;
                var oldName = prev.name || label('팀 이름 미설정', 'Unnamed team');
                groups.push(event(team, 'team-name', snapshot.nameChange, minute, ids,
                    oldName + ' → ' + name, label('팀 이름이 바뀌었네! 새 이름도 입에 익혀야지.',
                        'The team name changed! Time to get used to the new one.')));
            }
        }
        if (ids.length) {
            snapshot.ids = ids;
            if (Array.isArray(prev.ids) && prev.ids.join(',') !== ids.join(',')) {
                var added = ids.filter(function (id) { return prev.ids.indexOf(id) < 0; }).length;
                var removed = prev.ids.filter(function (id) { return ids.indexOf(id) < 0; }).length;
                snapshot.rosterChange = (number(prev.rosterChange) || 0) + 1;
                var roster = [];
                if (added) roster.push(label(added + '명 합류', added + (added === 1 ? ' addition' : ' additions')));
                if (removed) roster.push(label(removed + '명 탈퇴', removed + (removed === 1 ? ' departure' : ' departures')));
                groups.push(event(team, 'lineup', snapshot.rosterChange, minute, ids,
                    [name].concat(roster).join(' · '), label('팀 구성이 바뀌었네. 멤버들 앞으로의 활동도 응원할게.',
                        'The lineup has changed. I’m rooting for everyone in their next chapter.')));
            }
        }
        if (typeof team.debuted === 'boolean') {
            snapshot.debuted = team.debuted;
            if (prev.debuted === false && team.debuted) {
                groups.push(event(team, 'debut', 'first', minute, ids,
                    name + label(' 데뷔', ' debut'), label('드디어 데뷔라니! 오늘을 오래 기억할 거야.',
                        'They finally debuted! I’m going to remember today for a long time.')));
            }
        }
        if (stage !== null) {
            snapshot.stage = stage;
            if (stage && typeof prev.stage === 'string' && stage !== prev.stage) {
                snapshot.booking = (number(prev.booking) || 0) + 1;
                groups.push(event(team, 'stage-booked', snapshot.booking, minute, ids,
                    name + label(' 무대 예약', ' stage booking'), label('무대 일정 잡혔다고? 이번엔 무슨 무대를 보여줄까!',
                        'A stage date is booked! I wonder what they’re preparing this time.')));
            }
        }
        if (Array.isArray(team.performanceRecords)) {
            var records = team.performanceRecords.map(function (record) {
                return { record: record, ticks: number(field(record, 'PerformedTicks')) };
            }).filter(function (record) { return record.ticks > 0; });
            var count = number(team.performedCount);
            var latest = records.reduce(function (max, record) { return Math.max(max, record.ticks); }, 0);
            if (number(prev.performanceTicks) !== null && latest > prev.performanceTicks) {
                var fresh = records.filter(function (record) { return record.ticks > prev.performanceTicks; });
                fresh.slice(-5).forEach(function (info, index) {
                    groups.push(performanceResult(team, info, minute, info.ticks + ':' + index));
                });
            }
            if (latest || !count) snapshot.performanceTicks = Math.max(number(prev.performanceTicks) || 0, latest);
        }
        changes.team = snapshot;
    }

    function socialEntries(result, id, api, roster, schedule) {
        var found = [];
        var known = Array.isArray(result);
        var collections = schedule ? ['schedules', 'bases', 'overrides', 'days'] : ['events', 'socialEvents', 'siteEvents'];
        function visit(value, depth) {
            if (!value || typeof value !== 'object' || depth > 8) return;
            if (!Array.isArray(value)) {
                var linked = field(value, 'SiteEventId') || field(value, 'SocialEventId') ||
                    (!schedule && (field(value, 'EventId') || field(value, 'Id')));
                var nested = field(value, 'SiteEvent') || field(value, 'SocialEvent');
                var template = field(value, 'SocialEventTemplateId') || field(value, 'TemplateId') ||
                    field(value, 'Template') || field(nested, 'TemplateId') || field(value, 'EventDtId') ||
                    (schedule && (field(value, 'TimelineDtId') || field(value, 'TimelineName')));
                var eventKey = siteKey(linked || field(nested, 'Id'), field(value, 'SiteEventCityId') ||
                    field(value, 'SocialEventCityId') || field(value, 'CityId') || field(value, 'City') || field(nested, 'CityId'));
                var host = api.idValue(field(value, 'SiteEventHostEnttiyId') ||
                    field(value, 'SiteEventHostEntityId') || field(value, 'HostEntityId') || field(value, 'Host') ||
                    field(nested, 'HostEntityId'));
                var state = schedule ? field(value, 'ControlState') :
                    field(value, 'State') || field(value, 'CurrentState') || field(value, 'EventState');
                var cancelled = (schedule && number(state) === 4) || /(?:^|::)cancel(?:led)?$/i.test(String(state));
                if (eventKey || collections.some(function (key) { return field(value, key) !== undefined; })) known = true;
                var meeting = meetingTemplates.indexOf(template) >= 0 && (!(host > 0) || roster.indexOf(host) >= 0);
                var ceremony = ceremonyTemplates.indexOf(template) >= 0;
                if (eventKey && (meeting || ceremony) && !cancelled) {
                    var playing = !schedule && (number(state) === 3 || /(?:^|::)playing$/i.test(String(state)));
                    var active = !schedule && (playing || number(state) === 4 || number(state) === 5 ||
                        /(?:^|::)(?:closing|ended)$/i.test(String(state)));
                    found.push({ key: (meeting ? 'meeting:' : 'ceremony:') + eventKey, meeting: meeting,
                        ids: meeting && host > 0 ? [host, id] : [id], active: active,
                        title: clean(field(value, 'CustomEventName') || field(value, 'Name'), 65) });
                }
            }
            Object.keys(value).forEach(function (key) { visit(value[key], depth + 1); });
        }
        visit(result, 0);
        return { id: id, known: known, found: found };
    }

    function observeSocial(team, minute, results, entry, changes, groups) {
        if (!results.some(function (result) { return result.known; })) return;
        var saved = entry.meetings || {};
        var ready = Object.assign({}, saved.ready);
        var seen = Array.isArray(saved.seen) ? saved.seen : [];
        var current = new Map();
        results.forEach(function (result) {
            if (!result.known) return;
            result.found.forEach(function (meeting) {
                var item = current.get(meeting.key);
                if (!item) current.set(meeting.key, item = Object.assign({}, meeting, { ids: [], fresh: false }));
                item.ids = item.ids.concat(meeting.ids);
                item.fresh = item.fresh || ready[result.id] === true;
            });
            ready[result.id] = true;
        });
        current.forEach(function (item, key) {
            if (!item.fresh || seen.indexOf(key) >= 0) return;
            var title = item.meeting ? label(' 팬 미팅', ' fan meeting') : label(' 시상식', ' awards ceremony');
            var text = item.meeting
                ? label('팬 미팅 소식이다! 다른 팬들도 함께 모였으면 좋겠다.',
                    'Fan meeting news! I hope the other fans can get together too.')
                : label('시상식 참가 소식이라니. 오늘은 팀 응원하면서 지켜볼래!',
                    'The team is on the awards ceremony roster! I’ll be cheering them on.');
            groups.push(event(team, item.meeting ? 'fan-meeting' : 'awards-ceremony', key, minute, item.ids,
                item.title || teamName(team) + title + (item.active ? '' : label(' 일정', ' booking')), text));
        });
        var roster = {};
        members(team.ids).forEach(function (id) { if (ready[id]) roster[id] = true; });
        changes.meetings = {
            ready: roster,
            seen: Array.from(new Set(Array.from(current.keys()).concat(seen))).slice(0, 64)
        };
    }

    function awardRow(team, id, minute, key, ticks) {
        return event(team, 'award', id + ':' + key, minute, [id],
            label('게임 수상 기록', 'In-game award result'), label('수상 축하해! 노력해 온 시간들이 떠오른다.',
                'Congratulations on the award! I’m thinking about all the hard work behind it.'), 'game', ticks);
    }

    function awardActivity(value) {
        return /^(?:SnsFeed_)?MyFeed_Award$/i.test(value);
    }

    async function observe(api, team, id, minute, isCurrent) {
        if (!team || !Number.isSafeInteger(minute) || !isCurrent()) return false;
        var scope = storage.teamKey(team);
        var revision = storage.eventRevision();
        try {
            var live = await api.readTeamInfo(id);
            if (!isCurrent() || !live.supported || storage.teamKey(live) !== scope) return false;
            var roster = members(live.ids);
            var results = await Promise.all(roster.map(async function (member) {
                var query = { entity_id: String(member) };
                var result = await api.cli('social_event.get', query).catch(function () { return null; });
                var social = socialEntries(result, member, api, roster, false);
                if (social.known) return social;
                var schedule = await api.cli('schedule.list', query).catch(function () { return null; });
                return socialEntries(schedule, member, api, roster, true);
            }));
            if (!isCurrent() || revision !== storage.eventRevision()) return false;
            var entry = storage.eventsFor(team);
            var changes = {}, groups = [];
            observeTeam(live, minute, entry, changes, groups);
            observeSocial(live, minute, results, entry, changes, groups);
            return storage.saveEvents(team, minute, changes, groups.filter(Boolean));
        } catch (error) {
            console.warn('[ZoiPop] Community game event read failed', error);
            return false;
        }
    }

    function observeFeeds(team, author, feeds, minute) {
        if (!team || team.ids.indexOf(author) < 0 || !Array.isArray(feeds) || !Number.isSafeInteger(minute)) return false;
        try {
            var entry = storage.eventsFor(team);
            var awards = Object.assign({}, entry.awards);
            var published = Object.assign({}, entry.awardPublished);
            var newest = 0, groups = [];
            var prior = number(awards[author]);
            var day = Math.floor(minute / 1440);
            feeds.forEach(function (feed) {
                var ticks = number(feed.ticks);
                if (!(ticks > 0) || !/^\d+$/.test(feed.id)) return;
                newest = Math.max(newest, ticks);
                var winner = /^SnsFeed_Achieve_AwardWin$/i.test(feed.activity) || awardActivity(feed.activity) ||
                    (Array.isArray(feed.tags) && feed.tags.some(function (tag) {
                        return /^(?:SNSHashTag_)?(?:Player|NPC)AwardWin(?:_DisplayTextId)?$/i.test(tag);
                    }));
                if (prior === null || ticks <= prior || !winner || published[author] === day) return;
                groups.push(awardRow(team, author, minute, feed.id, ticks));
                published[author] = day;
            });
            if (!newest && feeds.length) return false;
            Object.keys(awards).forEach(function (member) {
                if (team.ids.indexOf(Number(member)) < 0) delete awards[member];
            });
            Object.keys(published).forEach(function (member) {
                if (team.ids.indexOf(Number(member)) < 0) delete published[member];
            });
            awards[author] = Math.max(prior || 0, newest);
            return storage.saveEvents(team, minute, { awards: awards, awardPublished: published }, groups.filter(Boolean));
        } catch (error) {
            console.warn('[ZoiPop] Community award observation failed', error);
            return false;
        }
    }

    function goodsKey(item) {
        return clean(item.eventId, 85) || JSON.stringify([item.registered, clean(item.category, 25),
            clean(item.title, 70), item.price, members(item.memberIds)]);
    }

    function release(item, team) {
        try {
            var title = clean(item.title, 70);
            var row = event(team, 'goods-release', goodsKey(item), item.registered, item.memberIds,
                title, label('신상 굿즈 떴다! ' + title + ' 기다린 사람 있어?',
                    'New merch just dropped! Anyone else been waiting for ' + title + '?'), 'merch');
            if (row) storage.saveEvents(team, item.registered, {}, [row]);
        } catch (error) {
            console.warn('[ZoiPop] Community merchandise release could not be saved', error);
        }
    }

    function purchase(item, slot, minute, confirmedRecipientIds) {
        try {
            if (!Number.isSafeInteger(slot) || !Number.isSafeInteger(minute)) return;
            var title = clean(item.title, 70);
            var ids = members(confirmedRecipientIds).filter(function (id) { return item.memberIds.indexOf(id) >= 0; });
            if (!ids.length) return;
            var key = goodsKey(item);
            var purchased = Array.isArray(storage.eventsFor(item).purchased) ? storage.eventsFor(item).purchased : [];
            var previous = purchased.find(function (record) { return Array.isArray(record) && record[0] === key; });
            var day = Math.floor(minute / 1440);
            if (previous && (previous[1] >= slot || previous[2] === day)) return;
            purchased = [[key, slot, day]].concat(purchased.filter(function (record) { return record !== previous; })).slice(0, 32);
            var text = [
                label(title + ' 구매 완료! 주문해 두니까 오늘 기분이 다르네.',
                    'I bought ' + title + '! Finally getting my order in made my day.'),
                label(title + ' 주문했어! 실물 볼 날 기다리는 중.',
                    'My order for ' + title + ' is in. I can’t wait to see it in person.'),
                label('고민하다 ' + title + ' 샀어. 굿즈 놓을 자리부터 만들어야겠다.',
                    'I finally went for ' + title + '. Time to make room for it on my shelf.')
            ][(day % 3 + 3) % 3];
            var row = event(item, 'goods-purchase', key + ':' + slot, minute, ids,
                title, text, 'review');
            storage.saveEvents(item, minute, { purchased: purchased }, [row]);
        } catch (error) {
            console.warn('[ZoiPop] Community purchase review could not be saved', error);
        }
    }

    function rows(team, ids, ai) {
        if (!team) return [];
        var entry = storage.eventsFor(team);
        var result = [];
        (Array.isArray(entry.groups) ? entry.groups : []).forEach(function (source) {
            if (!source || !Array.isArray(source.memberIds) || !Array.isArray(source.posts) ||
                ['game', 'merch', 'review'].indexOf(source.kind) < 0) return;
            var member = ids.find(function (id) { return source.memberIds.indexOf(id) >= 0; });
            if (member === undefined) return;
            var sourceLabel = source.kind === 'merch' ? label('굿즈 출시', 'Merch release') :
                source.kind === 'review' ? label('구매 후기', 'Purchase review') : label('게임 활동', 'Game activity');
            var posts = !ai && source.standardPosts ? source.standardPosts : source.posts;
            var sourceInfo = Object.assign({}, source, { sourceLabel: sourceLabel });
            posts.forEach(function (post, slot) {
                if (!post || typeof post.text !== 'string' || !Number.isSafeInteger(post.minute)) return;
                result.push({ member: member, memberIds: source.memberIds, sourcePosts: posts, eventSlot: slot,
                    source: sourceInfo, post: post });
            });
        });
        return result;
    }

    return { observe: observe, observeFeeds: observeFeeds, release: release, purchase: purchase, rows: rows };
})();
