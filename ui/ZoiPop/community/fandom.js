// The model gets display names and public topics only. Entity IDs stay in the save.
window.ZoiPopFandom = (function () {
    'use strict';
    var FAN_LIMIT = 20;
    var RECRUIT_INTERVAL = 3;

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

    function plan(job, saved) {
        var en = ZoiPopI18n.isEnglish;
        var ids = job.ids, names = job.members.map(function (m) { return m.name; });
        var state = saved && saved.version === 2
            ? JSON.parse(JSON.stringify(saved))
            : { version: 2, turn: 0, lastRecruit: 0, fans: [] };
        var fans = [], newFans = [], slots = [], posts = [];
        var originalCount = state.fans.length;
        var sent = {};
        function label(id) { return names[ids.indexOf(id)] || ''; }
        function memoryLabels(fan, localized) {
            return fan.memory.filter(function (entry) { return label(entry.by); }).map(function (entry) {
                return label(entry.by) + ' / ' + (localized && !en ? topics[entry.topic] || '소식' : entry.topic);
            });
        }
        function recruit(author, turn) {
            var index = state.fans.length;
            var id = 'f' + (index + 1);
            state.fans.push({ handle: '@zoi_fan_' + (index + 1), bias: author,
                loyalty: 35, last: 0, joined: false, memory: [], streak: 0 });
            newFans.push(id);
            state.lastRecruit = turn;
            return index;
        }
        state.fans.forEach(function (fan, i) {
            if (!label(fan.bias)) fan.bias = ids[i % ids.length];
        });
        // Capture memories from before this batch. Current posts are already in the request.
        var profiles = state.fans.map(function (fan, i) {
            return { id: 'f' + (i + 1), voice: fan.voice, bias: label(fan.bias),
                loyalty: fan.loyalty, memories: memoryLabels(fan, false) };
        });

        job.items.forEach(function (item) {
            var turn = ++state.turn, author = item.author, topic = item.topic;
            var ranked = state.fans.map(function (fan, i) {
                var gap = turn - fan.last;
                if (fan.joined && gap > 5) {
                    fan.loyalty = Math.max(0, fan.loyalty - 12);
                    if (fan.loyalty < 20) { fan.joined = false; fan.last = turn; fan.streak = 0; }
                }
                var affinity = fan.memory.some(function (m) { return m.topic === topic; });
                var score = (fan.bias === author ? 25 : 0) + fan.loyalty / 4 + (affinity ? 6 : 0)
                    + (i * 19 + turn * 13) % 37 - (gap === 1 && fan.joined ? 32 : 0);
                if (!fan.joined && fan.last && turn - fan.last < 6) score -= 100;
                return { index: i, score: score };
            }).sort(function (a, b) { return b.score - a.score; });
            var selected = ranked.slice(0, item.posts.length).map(function (entry) { return entry.index; });
            while (selected.length < item.posts.length) selected.push(recruit(author, turn));
            if (!newFans.length && state.fans.length < FAN_LIMIT && turn - state.lastRecruit >= RECRUIT_INTERVAL) {
                selected[selected.length - 1] = recruit(author, turn);
            }

            var first = slots.length + 1;
            var writers = [];
            selected.forEach(function (index, n) {
                var id = 'f' + (index + 1);
                var fan = state.fans[index];
                if (index < originalCount && !sent[id]) {
                    sent[id] = true;
                    fans.push(profiles[index]);
                }
                var event = '';
                if (!fan.joined) {
                    event = fan.last ? 'return' : 'join';
                    fan.loyalty = Math.max(35, fan.loyalty);
                    fan.joined = true;
                }
                fan.streak = fan.other === author ? fan.streak + 1 : 1;
                fan.other = author;
                if (fan.bias !== author && fan.streak >= (fan.loyalty >= 70 ? 5 : 3)) {
                    fan.bias = author;
                    event = 'switch';
                }
                fan.loyalty = Math.min(100, Math.max(0, fan.loyalty + (fan.bias === author ? 4 : -2)));
                fan.last = turn;
                var reply = n >= 2 && n === selected.length - 1;
                var memory = memoryLabels(fan, true);
                var profile = [(en ? 'Bias ' : '최애 ') + label(fan.bias),
                    (en ? 'Loyalty ' : '충성도 ') + fan.loyalty];
                if (event) profile.push(en ? event : { join: '입덕', return: '재입덕', switch: '최애 변경' }[event]);
                if (memory.length) profile.push((en ? 'Memory ' : '기억 ') + memory.join(', '));
                slots.push({ index: index, snapshot: profile.join(' · '), replyTo: reply ? slots[first - 1].index : null });
                writers.push([slots.length, id, reply ? first : 0, event]);
                fan.memory = fan.memory.slice(-1).concat({ by: author, topic: topic });
            });
            posts.push({ member: ids.indexOf(author), text: item.text, tags: item.tags,
                hasPhoto: item.photo, writers: writers });
        });
        return { state: state, slots: slots,
            batch: { group: job.group, members: job.members, fans: fans, newFans: newFans, posts: posts } };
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

    return { plan: plan, resolve: resolve, display: display, migrate: migrate, detachTeam: detachTeam };
})();
