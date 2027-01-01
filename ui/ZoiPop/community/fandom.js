// The model gets display names and public topics only. Entity IDs stay in the save.
window.ZoiPopFandom = (function () {
    'use strict';
    var FAN_LIMIT = 20;
    var RECRUIT_INTERVAL = 3;
    var TICKS_PER_DAY = 864000000000;
    var MINUTES_PER_DAY = 1440;
    var TRAITS = {
        group: ['올팬', 'Whole-team fan'],
        solo: ['개인팬', 'One-pick fan'],
        photo: ['사진 위주', 'Photo fan'],
        stage: ['무대 위주', 'Performance fan'],
        merch: ['굿즈 위주', 'Merch fan'],
        shipper: ['아이돌 커플링 과몰입형', 'Idol shipper']
    };
    var TRAIT_IDS = Object.keys(TRAITS);
    var eventMemoryLabels = {
        'stage-booked': '콘서트 예약', performance: '콘서트 결과',
        'goods-release': '굿즈 출시', 'goods-purchase': '굿즈 구매',
        debut: '데뷔', 'fan-meeting': '팬 미팅', 'awards-ceremony': '시상식 참가', award: '수상'
    };
    var PAIRING_TOPIC = /커플링|투\s*샷|둘의\s*조합|듀엣|듀오|케미|둘이\s*(?:함께|같이)|\b(?:duet|duo|sub[ -]?unit|pairing|chemistry)\b/i;
    var IMPORTANT_TOPICS = [
        ['debut', 'debutStage', 'award', 'disband', 'graduation', 'reunion'],
        ['comeback', 'hiatus', 'recovery', 'anniversary', 'prize', 'passed', 'join', 'leader', 'return', 'contract'],
        ['show', 'meet', 'fansign', 'chart', 'ceremony', 'evaluation', 'apology', 'goods']
    ];

    var topics = {
        recovery: '회복', hiatus: '활동 중단', health: '건강', apology: '사과', reunion: '재회',
        disband: '해체', contract: '계약', leader: '리더', join: '합류', anniversary: '기념일',
        award: '수상', prize: '상', chart: '차트', ceremony: '시상식', print: '잡지',
        representative: '졸업생 대표', graduation: '졸업', passed: '평가 통과', evaluation: '평가',
        examResult: '시험 결과', exam: '시험', class: '수업', schoolRun: '등하교', school: '학교',
        trainee: '연습생', debutStage: '첫 무대', debut: '데뷔', unit: '유닛', members: '멤버',
        friends: '친구', challenge: '챌린지', advert: '광고', busking: '버스킹', acting: '연기',
        writing: '작곡', vocal: '보컬', dance: '춤', study: '공부', sportsClub: '운동부',
        workout: '운동', art: '미술', commute: '출퇴근', weekday: '일상', morning: '아침',
        afternoon: '오후', fandom: '팬덤', hair: '헤어', makeup: '메이크업', selfie: '셀카',
        fashion: '패션', teaser: '티저', broadcast: '방송', fansign: '팬 사인회', home: '집',
        book: '독서', hobby: '취미', travel: '여행', pet: '반려동물', walk: '산책', mood: '기분',
        diet: '식단', conflict: '갈등', love: '사랑', season: '계절', resolution: '다짐',
        spoiler: '스포일러', nerves: '긴장', show: '공연', meet: '팬미팅', comeback: '컴백',
        record: '녹음', shoot: '촬영', goods: '굿즈', birthday: '생일', practice: '연습',
        return: '복귀', night: '밤', meal: '식사', thanks: '감사', photo: '사진', news: '소식'
    };

    function clip(value, limit) {
        return Array.from((value || '').replace(/[\s\x00-\x1f\x7f]+/g, ' ').trim()).slice(0, limit).join('');
    }

    function traitLabel(trait) {
        return (TRAITS[trait] || TRAITS.group)[ZoiPopI18n.isEnglish ? 1 : 0];
    }

    function topicLabel(topic) {
        if (ZoiPopI18n.isEnglish) return (topic || 'update').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
        return topics[topic] || '소식';
    }

    function importance(topic) {
        var tier = IMPORTANT_TOPICS.findIndex(function (entries) { return entries.indexOf(topic) >= 0; });
        return tier < 0 ? 0 : 3 - tier;
    }

    function rawDay(ticks) {
        return ticks > 0 ? Math.floor(ticks / TICKS_PER_DAY) : null;
    }

    function calendarDay(state, item) {
        if (item.event && Number.isSafeInteger(item.gameMinute)) return Math.floor(item.gameMinute / MINUTES_PER_DAY);
        var day = rawDay(item.ticks);
        if (day !== null && Number.isSafeInteger(state.dayOffset)) return day + state.dayOffset;
        if (Number.isSafeInteger(item.gameMinute)) return Math.floor(item.gameMinute / MINUTES_PER_DAY);
        return Number.isSafeInteger(state.day) ? state.day : null;
    }

    function projected(fan, day) {
        var loyalty = fan.loyalty, joined = fan.joined, leftDay = fan.leftDay;
        if (joined && Number.isSafeInteger(fan.lastDay) && Number.isSafeInteger(day)) {
            var start = Math.max(fan.lastDay + 4, fan.decayDay);
            var lost = Math.max(0, day - start);
            loyalty = Math.max(0, loyalty - lost * 4);
            if (lost && loyalty < 20) {
                leftDay = start + Math.max(1, Math.floor((fan.loyalty - 20) / 4) + 1);
                joined = false;
            }
        }
        return { loyalty: loyalty, joined: joined, leftDay: leftDay };
    }

    function addActivity(fan, entry) {
        fan.activity = fan.activity.slice(-9).concat(entry);
    }

    function settle(fan, day) {
        if (day <= fan.decayDay) return;
        var status = projected(fan, day);
        if (fan.joined && !status.joined) {
            fan.streak = 0;
            addActivity(fan, { day: status.leftDay, type: 'leave' });
        }
        Object.assign(fan, status, { decayDay: day });
        fan.participation = fan.participation.filter(function (entry) { return entry[0] > day - 14; });
    }

    function preference(fan, item, pairingInterest) {
        var bias = fan.bias === item.author;
        var topic = item.topic;
        switch (fan.trait) {
        case 'group': return ['members', 'unit', 'reunion', 'join', 'anniversary', 'debut'].indexOf(topic) >= 0 ? 20 : 9;
        case 'solo': return bias ? 24 : -6;
        case 'photo': return item.photo || ['photo', 'selfie', 'shoot', 'fashion'].indexOf(topic) >= 0 ? 25 : 1;
        case 'stage': return ['show', 'debutStage', 'dance', 'vocal', 'practice', 'busking', 'comeback', 'record'].indexOf(topic) >= 0 ? 23 : 2;
        case 'merch': return ['goods', 'fansign', 'teaser', 'record'].indexOf(topic) >= 0 ? 22 : 0;
        case 'shipper': return pairingInterest;
        default: return 0;
        }
    }

    function stableNumber(value) {
        var number = 0;
        for (var i = 0; i < value.length; i++) number = (number * 31 + value.charCodeAt(i)) >>> 0;
        return number;
    }

    function fanId(index) { return 'f' + (index + 1); }

    function plan(job, saved) {
        var en = ZoiPopI18n.isEnglish;
        var ids = job.ids, names = job.members.map(function (member) { return member.name; });
        var state = saved && saved.version === 2 && Array.isArray(saved.fans)
            ? JSON.parse(JSON.stringify(saved)) : { version: 2, fans: [] };
        var originalCount = state.fans.length;
        var fans = [], newFans = [], slots = [], posts = [], memories = [];
        var traits = {}, memoryIds = new Map(), sent = new Set();
        state.memories = state.memories || {};
        if (!Number.isSafeInteger(state.dayOffset) && job.clockAnchor &&
            Number.isSafeInteger(job.clockAnchor.gameMinute) && rawDay(job.clockAnchor.ticks) !== null) {
            var rawMinute = Math.floor(job.clockAnchor.ticks / (TICKS_PER_DAY / MINUTES_PER_DAY));
            var delta = job.clockAnchor.gameMinute - rawMinute;
            state.dayOffset = delta >= 0 && delta < MINUTES_PER_DAY * 365 ? 0 : Math.floor(delta / MINUTES_PER_DAY);
        }
        var firstDay = job.items.map(function (item) { return calendarDay(state, item); }).find(Number.isSafeInteger);
        if (!Number.isSafeInteger(firstDay)) {
            if (!Number.isSafeInteger(job.gameMinute)) throw { code: 'game_clock' };
            firstDay = Math.floor(job.gameMinute / MINUTES_PER_DAY);
        }
        if (!Number.isSafeInteger(state.nextRecruitDay)) state.nextRecruitDay = firstDay + RECRUIT_INTERVAL;
        if (!Number.isSafeInteger(state.recruits)) state.recruits = 0;
        delete state.turn;
        delete state.lastRecruit;
        function label(id) { return names[ids.indexOf(id)] || ''; }
        function biasCount(id) {
            return state.fans.filter(function (fan) { return fan.bias === id; }).length;
        }
        function chooseBias(author) {
            return ids.slice().sort(function (a, b) {
                return biasCount(a) - biasCount(b) || Number(b === author) - Number(a === author);
            })[0];
        }
        function initialize(fan, index) {
            if (!label(fan.bias)) fan.bias = chooseBias();
            fan.trait = fan.trait || TRAIT_IDS[index % TRAIT_IDS.length];
            if (Number.isSafeInteger(fan.decayDay)) return;
            fan.lastDay = firstDay;
            fan.decayDay = firstDay;
            fan.recent = [];
            fan.important = [];
            fan.relations = {};
            fan.participation = [];
            fan.activity = [];
            fan.streak = 0;
            // Legacy memories have no source or date. Keep them for existing AI voices until newer memories fill the list.
            fan.legacy = (fan.memory || []).filter(function (entry) { return !!label(entry.by); });
            delete fan.memory;
            delete fan.other;
        }
        state.fans.forEach(initialize);

        function recruit(item) {
            var index = state.fans.length, id = fanId(index);
            var fan = { handle: '@zoi_fan_' + (index + 1), bias: chooseBias(item.author),
                loyalty: 35, joined: false };
            initialize(fan, index);
            state.fans.push(fan);
            newFans.push(id);
            return index;
        }
        function recruitCredits(day) {
            if (day >= state.nextRecruitDay) {
                var arrivals = 1 + Math.floor((day - state.nextRecruitDay) / RECRUIT_INTERVAL);
                state.nextRecruitDay += arrivals * RECRUIT_INTERVAL;
                state.recruits = Math.min(FAN_LIMIT - state.fans.length, state.recruits + arrivals);
            }
        }
        function remember(fan, key) {
            function newer(a, b) {
                var first = state.memories[a], second = state.memories[b];
                return second.day - first.day || second.ticks - first.ticks;
            }
            fan.recent = [key].concat(fan.recent.filter(function (entry) { return entry !== key; })).sort(newer).slice(0, 5);
            if (state.memories[key].importance) {
                fan.important = [key].concat(fan.important.filter(function (entry) { return entry !== key; })).sort(function (a, b) {
                    return state.memories[b].importance - state.memories[a].importance || newer(a, b);
                }).slice(0, 5);
            }
            if (fan.recent.length >= 5) delete fan.legacy;
        }
        function memoryRefs(fan, currentKey, day) {
            var keys = fan.recent.concat(fan.important).filter(function (key, i, all) {
                var entry = state.memories[key];
                return key !== currentKey && all.indexOf(key) === i && entry && entry.day <= day;
            });
            var refs = keys.map(function (key) {
                var entry = state.memories[key];
                if (!memoryIds.has(key)) {
                    memoryIds.set(key, memories.length);
                    memories.push({ member: entry.member, day: entry.day, summary: entry.summary,
                        topic: entry.topic, important: entry.importance > 0 });
                }
                return memoryIds.get(key);
            });
            (fan.legacy || []).slice(0, Math.max(0, 5 - fan.recent.length)).forEach(function (entry) {
                if (!label(entry.by)) return;
                var key = 'legacy/' + entry.by + '/' + entry.topic;
                if (!memoryIds.has(key)) {
                    memoryIds.set(key, memories.length);
                    memories.push({ member: label(entry.by), day: null, summary: topicLabel(entry.topic),
                        topic: entry.topic, important: false });
                }
                var reference = memoryIds.get(key);
                if (refs.indexOf(reference) < 0) refs.push(reference);
            });
            return refs;
        }
        function pickTarget(index, selected, n, day, seed) {
            var fan = state.fans[index];
            return selected.slice(0, n).map(function (candidate, position) {
                var other = state.fans[candidate];
                var tie = fan.relations[fanId(candidate)];
                var score = (other.bias === fan.bias ? 5 : 0) + (other.trait === fan.trait ? 4 : 0) +
                    (tie ? Math.min(10, tie.count * 2) - (day === tie.day ? 14 : 0) : 4) +
                    stableNumber(seed + '/reply/' + index + '/' + candidate) % 17;
                return { index: candidate, position: position, score: score };
            }).sort(function (a, b) { return b.score - a.score; })[0];
        }
        function link(index, target, day) {
            var fan = state.fans[index], other = state.fans[target];
            var prior = fan.relations[fanId(target)];
            var tie = { count: prior ? Math.min(9999, prior.count + 1) : 1, day: day };
            fan.relations[fanId(target)] = tie;
            other.relations[fanId(index)] = tie;
            return prior ? Math.min(3, prior.count) : 0;
        }

        job.items.forEach(function (item) {
            var authoredDay = calendarDay(state, item);
            if (authoredDay === null) authoredDay = firstDay;
            var day = Number.isSafeInteger(state.day) ? Math.max(state.day, authoredDay) : authoredDay;
            state.day = day;
            recruitCredits(day);
            var author = item.author, topic = item.topic;
            var key = (item.event ? 'event' : author) + '/' + item.id, seed = key + '/' + item.ticks;
            var subject = label(author) || job.group || (en ? 'The team' : '팀');
            var pairingInterest = -6;
            if (ids.length > 1) {
                if (topic === 'unit' || PAIRING_TOPIC.test(item.text + ' ' + item.tags)) {
                    pairingInterest = 28;
                } else if (topic === 'members') {
                    pairingInterest = 20;
                }
            }
            var ranked = state.fans.map(function (fan, i) {
                settle(fan, day);
                var total = fan.participation.reduce(function (count, entry) { return count + entry[1]; }, 0);
                var today = fan.participation.find(function (entry) { return entry[0] === day; });
                var score = preference(fan, item, pairingInterest) + (fan.bias === author ? 8 : 0) + Math.floor(fan.loyalty / 10) +
                    stableNumber(seed + '/' + i) % 29 - total * 5 - (today ? today[1] * 13 : 0);
                if (!fan.joined) score += Number.isSafeInteger(fan.leftDay) && day - fan.leftDay < 3 ? -1000 : -12;
                return { index: i, score: score };
            }).sort(function (a, b) { return b.score - a.score; });
            var needed = item.posts.length;
            var arrivals = Math.min(needed, FAN_LIMIT - state.fans.length,
                Math.max(needed - ranked.length, state.recruits));
            var selected = ranked.slice(0, needed - arrivals).map(function (entry) { return entry.index; });
            state.recruits = Math.max(0, state.recruits - arrivals);
            while (selected.length < needed) selected.push(recruit(item));
            var first = slots.length + 1, writers = [];
            var summary = item.text || item.tags;
            if (item.event) summary = ZoiPopText(eventMemoryLabels[item.event]) + ' · ' + summary;
            state.memories[key] = { author: author, source: item.id, ticks: item.ticks, member: subject,
                day: authoredDay, summary: clip(summary, 72) || (en ? 'Photo post' : '사진 게시물'),
                topic: topic, importance: importance(topic) };
            if (item.event) state.memories[key].event = item.event;
            selected.forEach(function (index, n) {
                var id = fanId(index), fan = state.fans[index];
                traits[id] = fan.trait;
                if (index < originalCount && !sent.has(id)) {
                    sent.add(id);
                    fans.push({ id: id, voice: fan.voice, bias: label(fan.bias), loyalty: fan.loyalty });
                }
                var event = '';
                var canReturn = !Number.isSafeInteger(fan.leftDay) || day - fan.leftDay >= 3;
                if (!fan.joined && canReturn) {
                    event = fan.last || fan.activity.length ? 'return' : 'join';
                    fan.loyalty = Math.max(35, fan.loyalty);
                    fan.joined = true;
                    delete fan.leftDay;
                }
                var today = fan.participation[fan.participation.length - 1];
                if (!today || today[0] !== day) {
                    today = [day, 0];
                    fan.participation.push(today);
                }
                if (fan.joined && !today[1] && author !== null) {
                    fan.streak = fan.other === author ? fan.streak + 1 : 1;
                    fan.other = author;
                    var biasDelta = biasCount(fan.bias) - biasCount(author);
                    var switchThreshold = (fan.trait === 'solo' || fan.loyalty >= 70 ? 5 : 3) +
                        (biasDelta === 0 ? 1 : 0);
                    if (!event && fan.bias !== author && fan.trait !== 'group' &&
                        fan.streak >= switchThreshold && biasDelta >= 0 &&
                        (!Number.isSafeInteger(fan.switchedDay) || day - fan.switchedDay >= 7)) {
                        fan.bias = author;
                        fan.switchedDay = day;
                        event = 'switch';
                    }
                    fan.loyalty = Math.min(100, fan.loyalty + (fan.bias === author ? 4 : 2));
                }
                if (fan.joined && !today[1] && author === null) fan.loyalty = Math.min(100, fan.loyalty + 2);
                today[1]++;
                if (fan.joined) fan.lastDay = day;
                fan.decayDay = day;
                delete fan.last;
                var reply = n > 0 && (n === selected.length - 1 || (selected.length >= 5 && n === 2));
                var target = reply ? pickTarget(index, selected, n, day, seed) : null;
                var tie = target ? link(index, target.index, day) : 0;
                var snapshot = [(en ? 'Bias ' : '최애 ') + label(fan.bias), (en ? 'Loyalty ' : '충성도 ') + fan.loyalty];
                if (event) snapshot.push(en ? event : { join: '입덕', return: '재입덕', switch: '최애 변경' }[event]);
                slots.push({ index: index, snapshot: snapshot.join(' · '), replyTo: target ? target.index : null });
                writers.push([slots.length, id, target ? first + target.position : 0, event,
                    memoryRefs(fan, key, authoredDay), tie, ids.indexOf(fan.bias)]);
                var activity = { day: day, type: event || (target ? 'reply' : 'post'), author: author, source: item.id };
                if (item.event) activity.event = item.event;
                if (target) activity.replyTo = fanId(target.index);
                addActivity(fan, activity);
                remember(fan, key);
            });
            var source = { member: author === null ? null : ids.indexOf(author), text: item.text, tags: item.tags,
                hasPhoto: item.photo, day: authoredDay, writers: writers };
            if (item.event) source.kind = item.event;
            posts.push(source);
        });
        var retained = new Set();
        state.fans.forEach(function (fan) {
            fan.recent.concat(fan.important).forEach(function (key) { retained.add(key); });
        });
        Object.keys(state.memories).forEach(function (key) {
            if (!retained.has(key)) delete state.memories[key];
        });
        var batch = { group: job.group, members: job.members, fans: fans, newFans: newFans, posts: posts,
            traits: traits, memories: memories };
        if (job.fandom) batch.fandom = job.fandom;
        if (job.leader >= 0) batch.leader = job.leader;
        return { state: state, slots: slots, batch: batch };
    }

    function resolve(plan, generated, team) {
        if (!Array.isArray(generated) || generated.length !== plan.batch.newFans.length) return null;
        var fans = plan.state.fans;
        var names = new Set();
        fans.forEach(function (fan) {
            if (fan.name) names.add(fan.name.toLowerCase());
        });
        for (var i = 0; i < generated.length; i++) {
            var data = generated[i];
            var expected = plan.batch.newFans[i];
            if (!data || data.id !== expected || typeof data.name !== 'string' || typeof data.voice !== 'string') return null;
            var name = data.name.trim(), voice = data.voice.trim();
            if (!name || Array.from(name).length > 20 || !voice || Array.from(voice).length > 100 ||
                /[\x00-\x1f\x7f]/.test(name + voice)) return null;
            var fan = fans[Number(expected.slice(1)) - 1];
            if (names.has(name.toLowerCase())) {
                var base = Array.from(name).slice(0, 15).join('');
                var suffix = 2;
                do { name = base + ' ' + suffix++; } while (names.has(name.toLowerCase()));
            }
            names.add(name.toLowerCase());
            fan.name = name;
            fan.voice = voice;
        }
        return plan.slots.map(function (slot) {
            var reaction = { fanTeam: team, fanId: 'f' + (slot.index + 1), fanSnapshot: slot.snapshot };
            if (slot.replyTo !== null) reaction.fanReplyId = 'f' + (slot.replyTo + 1);
            return reaction;
        });
    }

    function findFan(fandom, team, id) {
        if (!fandom || !Object.prototype.hasOwnProperty.call(fandom, team) ||
            typeof id !== 'string' || !/^f[1-9][0-9]*$/.test(id)) return null;
        var group = fandom[team];
        return group && Array.isArray(group.fans) ? group.fans[Number(id.slice(1)) - 1] : null;
    }

    function fanHandle(fan, id) {
        return fan && fan.handle ||
            (typeof id === 'string' && /^f[1-9][0-9]*$/.test(id) ? '@zoi_fan_' + id.slice(1) : '');
    }

    function profile(fandom, team, id, minute) {
        var fan = findFan(fandom, team, id);
        if (!fan) return null;
        var state = fandom[team];
        var day = Number.isSafeInteger(minute) ? Math.floor(minute / MINUTES_PER_DAY) : state.day;
        var status = projected(fan, day);
        function memoryEntries(keys) {
            return (keys || []).map(function (key) { return state.memories[key]; }).filter(Boolean);
        }
        var relations = Object.keys(fan.relations || {}).map(function (other) {
            return Object.assign({ id: other, name: (findFan(fandom, team, other) || {}).name }, fan.relations[other]);
        }).sort(function (a, b) { return b.count - a.count || b.day - a.day; });
        var activity = (fan.activity || []).slice();
        if (fan.joined && !status.joined) activity = activity.slice(-9).concat({ day: status.leftDay, type: 'leave' });
        return { fan: fan, loyalty: status.loyalty, joined: status.joined,
            trait: fan.trait || TRAIT_IDS[(Number(id.slice(1)) - 1) % TRAIT_IDS.length],
            recent: memoryEntries(fan.recent), important: memoryEntries(fan.important),
            relations: relations, activity: activity };
    }

    function display(post, fandom) {
        if (!post.fanTeam || !post.fanId) return post;
        var fan = findFan(fandom, post.fanTeam, post.fanId);
        var handle = fanHandle(fan, post.fanId);
        var reply = post.fanReplyId && findFan(fandom, post.fanTeam, post.fanReplyId);
        return {
            name: fan && fan.name || post.name || handle,
            handle: handle,
            fan: [fan && fan.voice, post.fanSnapshot].filter(Boolean).join(' · ') || post.fan,
            replyTo: post.fanReplyId ? fanHandle(reply, post.fanReplyId) : post.replyTo
        };
    }

    function mapCommunityPosts(state, convert) {
        var community = state.community;
        if (!community) return;
        var next = community;
        Object.keys(community).forEach(function (author) {
            var groups = community[author];
            if (!Array.isArray(groups)) return;
            var changed = false;
            var nextGroups = groups.map(function (group) {
                if (!group || !Array.isArray(group.posts)) return group;
                var posts = group.posts.map(function (post) { return post && post.ai ? convert(post) : post; });
                if (posts.every(function (post, i) { return post === group.posts[i]; })) return group;
                changed = true;
                return Object.assign({}, group, { posts: posts });
            });
            if (!changed) return;
            if (next === community) next = Object.assign({}, community);
            next[author] = nextGroups;
        });
        if (next !== community) state.community = next;
    }

    function matchesLegacy(post, fan) {
        return fan && post.handle === fan.handle && post.name === fan.name &&
            typeof post.fan === 'string' && typeof fan.voice === 'string' &&
            fan.voice && post.fan.indexOf(fan.voice + ' · ') === 0;
    }

    function migrate(state, bytes) {
        if (state.communityFanRefs || !state.community || !state.fandom || !bytes) return;
        var fandom = state.fandom;
        var byHandle = new Map();
        Object.keys(fandom).forEach(function (team) {
            var group = fandom[team];
            if (!group || group.version !== 2 || !Array.isArray(group.fans)) return;
            group.fans.forEach(function (fan, i) {
                if (!fan || !fan.handle) return;
                var matches = byHandle.get(fan.handle);
                if (!matches) byHandle.set(fan.handle, matches = []);
                matches.push({ team: team, id: 'f' + (i + 1), fan: fan });
            });
        });
        var staged = { community: state.community };
        mapCommunityPosts(staged, function (post) {
            if (post.fanTeam || post.fanArchived || typeof post.fan !== 'string' || !post.name || !post.handle) return post;
            // Older posts carry neither the team key nor the fan id. Preserve ambiguous identities verbatim.
            var matches = (byHandle.get(post.handle) || []).filter(function (entry) {
                return matchesLegacy(post, entry.fan);
            });
            if (matches.length !== 1) return post;
            var match = matches[0];
            var snapshot = post.fan.slice(match.fan.voice.length + ' · '.length);
            if (!/^(?:Bias .+ · Loyalty \d+|최애 .+ · 충성도 \d+)(?: · |$)/.test(snapshot)) return post;
            var next = Object.assign({}, post, { fanTeam: match.team, fanId: match.id, fanSnapshot: snapshot });
            delete next.name;
            delete next.handle;
            delete next.fan;
            var replies = (byHandle.get(post.replyTo) || []).filter(function (entry) { return entry.team === match.team; });
            if (replies.length === 1) {
                next.fanReplyId = replies[0].id;
                delete next.replyTo;
            } else if (!post.replyTo) delete next.replyTo;
            return next;
        });
        if (staged.community === state.community) return;
        staged.communityFanRefs = 1;
        if (bytes(staged) >= bytes({ community: state.community })) return;
        state.community = staged.community;
        state.communityFanRefs = staged.communityFanRefs;
    }

    function detachTeam(state, team) {
        var group = !state.communityFanRefs && (state.fandom || {})[team];
        var legacyFans = group && group.version === 2 && Array.isArray(group.fans) ? group.fans : [];
        mapCommunityPosts(state, function (post) {
            if (post.fanTeam !== team) {
                // A later load must not match an old post solely because this team was removed.
                if (post.fanTeam || post.fanArchived || !legacyFans.some(function (fan) { return matchesLegacy(post, fan); })) return post;
                return Object.assign({}, post, { fanArchived: true });
            }
            var next = Object.assign({}, post, display(post, state.fandom), { fanArchived: true });
            delete next.fanTeam;
            delete next.fanId;
            delete next.fanSnapshot;
            delete next.fanReplyId;
            return next;
        });
    }

    return { plan: plan, resolve: resolve, display: display, migrate: migrate, detachTeam: detachTeam,
        profile: profile, traitLabel: traitLabel, topicLabel: topicLabel };
})();
