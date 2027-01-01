window.ZoiPopManageSections = {};

window.mountZoiPopManage = function (main, profile, setLoading, onPossessed, onIdle, confirmation, closePhoneApp) {
    'use strict';

    var cli = ZoiPopI18n.cli;
    var decodePayload = ZoiPopI18n.decodePayload;
    var currentId = null;
    var displayedId = null;
    var loading = false;
    var opening = false;
    var activeTeam = null;
    var pendingReply = null;
    var pendingSale = null;
    var pendingCommunity = null;
    var replyEvents = false;
    var communityReplyEvents = false;

    var sections = window.ZoiPopManageSections;
    var teamNotice = '<div class="team-required" role="status" style="display:none">' +
        ZoiPopText('아이돌 팀에 소속되어 있어야 볼 수 있습니다.') + '</div>';
    main.innerHTML = `
        ${teamNotice}
        <div class="team-sections" style="display:none">
        ${sections.concert.html}
        ${sections.practiceSchedule.html}
        ${sections.teamNameChange.html}
        ${sections.teamMembers.html}
        ${sections.dangerZone.html}
        </div>
    `;

    main.querySelectorAll('.section-head').forEach(function (button) {
        var body = main.querySelector('#' + button.getAttribute('aria-controls'));
        var indicator = button.querySelector('.section-indicator');
        button.addEventListener('click', function () {
            var expand = button.getAttribute('aria-expanded') !== 'true';
            button.setAttribute('aria-expanded', String(expand));
            body.style.display = expand ? '' : 'none';
            indicator.textContent = expand ? '\u2212' : '+';
        });
    });

    var api = {
        get currentId() { return currentId; },
        get displayedId() { return displayedId; },
        get activeTeam() { return activeTeam; },
        teamNotice: teamNotice,
        cli: cli,
        windowConfig: windowConfig,
        idValue: idValue,
        teamEntries: teamEntries,
        teamStats: profile.teamStats,
        getTeam: getTeam,
        getPossessedEntityId: getPossessedEntityId,
        readTeamInfo: readTeamInfo,
        sendRequest: sendRequest,
        sendCommunityRequest: sendCommunityRequest,
        delay: delay,
        requestIdolAction: requestIdolAction,
        beginAction: beginAction,
        endAction: endAction,
        setConfirmation: confirmation.setConfirmation,
        showNotice: showNotice,
        errorText: errorText,
        refresh: refresh
    };
    var concert = sections.concert.mount(main, requestIdolAction, cli);
    var concertButton = concert.button;
    var practiceButton = sections.practiceSchedule.mount(main, requestIdolAction);
    var renameButton = sections.teamNameChange.mount(main, requestIdolAction);
    var members = sections.teamMembers.mount(main, api);
    var danger = sections.dangerZone.mount(main, api);

    function showNotice(section, message, kind) {
        var noticeEl = main.parentNode.querySelector('#' + section + '-notice');
        noticeEl.textContent = message;
        noticeEl.className = 'notice' + (kind ? ' ' + kind : '');
    }

    function errorText(error) {
        if (error && typeof error.message === 'string') return error.message;
        return String(error || ZoiPopText('알 수 없는 오류'));
    }

    function idValue(value) {
        if (typeof value === 'number') return value;
        if (value && typeof value === 'object') return Number(value.value === undefined ? value.Value : value.value);
        return Number(value);
    }

    async function getPossessedEntityId() {
        var possessed;
        var entityId;
        for (var attempt = 0; attempt < 3; attempt++) {
            possessed = await cli('entity.get_possessed');
            entityId = idValue(possessed && possessed.entity_id);
            if (entityId > 0) return entityId;
            if (attempt < 2) await new Promise(function (resolve) { setTimeout(resolve, 300); });
        }

        console.error('[ZoiPop] entity.get_possessed returned no valid entity ID:', possessed);
        throw new Error(ZoiPopText('현재 조이 ID를 확인할 수 없습니다. 조이를 선택한 뒤 새로고침해 주세요.'));
    }

    async function readCurrentCharacter(entityId) {
        var character;
        if (!entityId) {
            try {
                character = await cli('entity.get_character_info');
            } catch (error) {
                console.warn('[ZoiPop] 현재 조이 직접 조회 실패:', error);
            }
            entityId = idValue(character && character.entity_id);
            if (entityId > 0) return { entityId: entityId, character: character };
            entityId = await getPossessedEntityId();
        }
        try {
            character = await cli('entity.get_character_info', { entity_id: entityId });
            return { entityId: entityId, character: character };
        } catch (error) {
            return { entityId: entityId, character: null, error: errorText(error) };
        }
    }

    function getIdolSlot(careerComponent) {
        var slots = careerComponent && (careerComponent.careerSlots || careerComponent.CareerSlots);
        if (!slots) return null;
        if (Array.isArray(slots)) {
            for (var i = 0; i < slots.length; i++) {
                if (String(slots[i].slotType || slots[i].SlotType || '').toLowerCase() === 'idol') return slots[i];
            }
            return null;
        }
        return slots.idol || slots.Idol || null;
    }

    function teamEntries(career) {
        var teams = career && (career.idolTeams || career.IdolTeams);
        if (!teams) return null;
        return Array.isArray(teams) ? teams : Object.keys(teams).map(function (key) { return teams[key]; });
    }

    function getTeam(career, entityId) {
        var entries = teamEntries(career);
        if (!entries) return null;
        for (var i = 0; i < entries.length; i++) {
            if (!entries[i] || entries[i].bDisbanded || entries[i].disbanded || entries[i].Disbanded) continue;
            var members = entries[i].memberIds || entries[i].MemberIds || [];
            for (var j = 0; j < members.length; j++) {
                if (idValue(members[j]) === entityId) return entries[i];
            }
        }
        return null;
    }

    async function readTeamInfo(entityId) {
        var component = await cli('entity.reflect', { entity_id: entityId, component: 'FB2CareerComponent' });
        var idolSlot = getIdolSlot(component);
        if (!idolSlot) return { supported: false, hasCareer: false, error: ZoiPopText('현재 선택된 조이에게 아이돌 커리어가 없습니다.') };

        var careerEntityId = idValue(idolSlot.careerEntityId || idolSlot.CareerEntityId);
        if (!(careerEntityId > 0)) throw new Error(ZoiPopText('아이돌 커리어의 팀 데이터 ID를 찾을 수 없습니다.'));

        var career = await cli('entity.reflect', { entity_id: careerEntityId });
        var team = getTeam(career, entityId);
        if (!team) return { supported: false, hasCareer: true, error: ZoiPopText('현재 선택된 조이가 속한 팀을 커리어 데이터에서 찾을 수 없습니다.') };

        var stageEvent = team.stageEventId === undefined ? team.StageEventId : team.stageEventId;
        var stageId = idValue(stageEvent);
        var rabbitHole = team.rabbitHoleStageTimelineId === undefined ? team.RabbitHoleStageTimelineId : team.rabbitHoleStageTimelineId;
        var name = team.teamName || team.TeamName || {};
        return {
            supported: true,
            careerId: careerEntityId,
            teamId: idValue(team.teamId === undefined ? team.TeamId : team.teamId),
            ids: (team.memberIds || team.MemberIds).map(idValue),
            leaderId: idValue(team.leaderMemberId || team.LeaderMemberId),
            teamName: profile.teamName(team),
            performanceRecords: team.performanceRecords || team.PerformanceRecords,
            customName: name.customName || name.CustomName || '',
            stageEvent: stageEvent || null,
            rabbitHoleStage: rabbitHole || '',
            debuted: team.bDebuted === undefined ? team.BDebuted : team.bDebuted,
            performedCount: team.performedCount === undefined ? team.PerformedCount : team.performedCount,
            hasScheduledStage: stageId > 0
        };
    }

    function updateButtons() {
        var busy = loading || opening;
        setLoading(busy);
        members.lock(busy, activeTeam);
        danger.lock(busy, activeTeam);
        profile.button.disabled = busy;
        concertButton.disabled = practiceButton.disabled = renameButton.disabled = busy || !currentId;
    }

    function beginAction() {
        if (!currentId || loading || opening || confirmation.isOpen) return false;
        opening = true;
        updateButtons();
        return true;
    }

    function endAction() {
        opening = false;
        updateButtons();
        onIdle();
    }

    function updateTeamPages() {
        var root = main.parentNode;
        root.querySelectorAll('.team-sections').forEach(function (sections) {
            sections.style.display = !loading && activeTeam ? 'block' : 'none';
        });
        root.querySelectorAll('.team-required').forEach(function (notice) {
            notice.style.display = !loading && !activeTeam ? 'block' : 'none';
        });
    }

    async function refresh(entityId) {
        if (loading || opening) return;
        if (confirmation.isOpen) confirmation.setConfirmation(null);
        loading = true;
        try {
            activeTeam = null;
            updateTeamPages();
            currentId = null;
            displayedId = null;
            profile.loadStats(null);
            updateButtons();
            showNotice('profile', '');
            members.loading();
            concert.loading();
            main.querySelectorAll('.notice').forEach(function (notice) {
                notice.textContent = '';
                notice.className = 'notice';
            });
            var actor = await readCurrentCharacter(entityId);
            currentId = actor.entityId;
            displayedId = actor.entityId;
            profile.render(actor.character, ZoiPopText('팀 정보 확인 중'));
            var team;
            try {
                team = await readTeamInfo(currentId);
            } catch (error) {
                team = { error: errorText(error) };
            }
            var activeName = profile.render(actor.character, team.teamName || ZoiPopText('팀 정보 확인 불가'), currentId === team.leaderId);
            var stats = profile.loadStats(currentId, team, api).catch(function (error) {
                console.warn('[ZoiPop] 프로필 정보 조회 실패', error);
            });
            if (team.supported && Number.isSafeInteger(team.teamId) && team.teamId >= 0) activeTeam = team;
            await Promise.all([stats, members.update(team, activeName)]);
            concert.render(team.hasScheduledStage);
            if (team.hasCareer === false) currentId = null;
            var profileError = team.supported === false ? actor.error : team.error || actor.error;
            showNotice('profile', profileError || '', profileError ? 'error' : '');
        } catch (error) {
            if (!currentId) profile.render(null, ZoiPopText('팀 정보 확인 불가'));
            currentId = null;
            activeTeam = null;
            members.error();
            concert.error();
            showNotice('profile', errorText(error), 'error');
        } finally {
            loading = false;
            updateTeamPages();
            updateButtons();
            onIdle();
        }
    }

    function windowConfig(key, value) {
        var params = { mod_id: wf.MOD_ID, section: 'ZoiPop', key: key };
        if (value === undefined) return cli('uimod.cfg_load', params);
        params.value = value;
        return cli('uimod.cfg_save', params);
    }

    function delay(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    function messageContent(data) {
        var message = decodePayload(data);
        return message && message.content !== undefined ? decodePayload(message.content) : message;
    }

    function receiveReply(data) {
        var reply = messageContent(data);
        var value = reply && reply.value;
        if (typeof value !== 'string') return;
        var pending = value.indexOf('sale_') === 0 ? pendingSale : pendingReply;
        if (pending && value.indexOf(pending.prefix) === 0) {
            pending.resolve(value);
        }
    }

    async function sendRequest(token, timeout, onDispatch) {
        // Background payouts have a separate mailbox from foreground phone actions.
        var sale = token.indexOf('sale_') === 0;
        if (sale ? pendingSale : pendingReply) throw new Error(ZoiPopText('이전 요청이 처리 중입니다.'));
        var timer;
        var pending;
        var result = new Promise(function (resolve) {
            pending = { prefix: token + '_', resolve: resolve };
        });
        if (sale) pendingSale = pending;
        else pendingReply = pending;
        try {
            if (onDispatch) onDispatch();
            await windowConfig(sale ? 'sale' : 'request', token);
            timer = setTimeout(pending.resolve, timeout);
            if (!replyEvents) {
                // Allow the B1 bridge one cycle before checking the saved reply.
                await delay(900);
                var early = await savedReply(token);
                if (early) return early;
            }
            var value = await result;
            return value === undefined ? await savedReply(token) : value;
        } finally {
            clearTimeout(timer);
            if (sale) pendingSale = null;
            else pendingReply = null;
        }
    }

    async function sendCommunityRequest(token, timeout) {
        var cached = token.indexOf('communitycache_') === 0;
        if (!cached && !communityReplyEvents) return null;
        if (pendingCommunity) throw new Error(ZoiPopText('이전 요청이 처리 중입니다.'));
        var timer;
        var result = new Promise(function (resolve) {
            pendingCommunity = { prefix: token + '_', resolve: resolve };
        });
        try {
            await windowConfig('communityRequest', token);
            if (!cached) {
                timer = setTimeout(pendingCommunity.resolve, timeout);
                return await result;
            }
            var deadline = Date.now() + timeout;
            do {
                await delay(300);
                var reply = await savedReply(token, 'communityReply');
                if (reply) return reply;
            } while (Date.now() < deadline);
            return null;
        } finally {
            clearTimeout(timer);
            pendingCommunity = null;
        }
    }

    async function savedReply(token, key) {
        try {
            key = key || (token.indexOf('sale_') === 0 ? 'saleReply' : 'reply');
            var reply = await windowConfig(key);
            if (reply && typeof reply.value === 'string' && reply.value.indexOf(token + '_') === 0) {
                if (key === 'communityReply') await windowConfig(key, 'consumed').catch(function () {});
                return reply.value;
            }
        } catch (error) {
            if (!/key not found:\s*\[ZoiPop\]\s*(sale|community)?reply/i.test(errorText(error))) throw error;
        }
        return null;
    }

    async function requestIdolAction(action, title, options) {
        options = options || {};
        if (options.requiresTeam && !activeTeam) return;
        if (!beginAction()) return;
        var section = options.section || action;
        try {
            showNotice(section, title + ZoiPopText(' 요청 중입니다.'), '');
            var actor = await readCurrentCharacter();
            if (actor.entityId !== currentId) throw new Error(ZoiPopText('조이가 변경되었습니다. 새로고침해 주세요.'));
            if (options.requiresTeam) {
                var team = await readTeamInfo(currentId);
                if (!activeTeam || team.careerId !== activeTeam.careerId || team.teamId !== activeTeam.teamId)
                    throw new Error(ZoiPopText('활동 팀이 변경되었습니다. 새로고침해 주세요.'));
            }
            var token = action + '_' + currentId + '_' + Date.now();
            if (options.closeImmediately) {
                await windowConfig('request', token);
                returnToPhoneHome(section);
                return;
            }
            var value = await sendRequest(token, 3600);
            if (options.onReply && options.onReply(value, token)) {
                showNotice(section, '', '');
                return;
            }
            if (value === token + '_failed') throw new Error(title + ZoiPopText(' 호출 실패. ZoiPop Lua 로그를 확인해 주세요.'));
            var dispatched = value === token + '_sent';
            if (options.verify) {
                // Dispatch precedes replication of the team change to the client.
                if (dispatched) await delay(600);
                var applied = await options.verify(action, team, actor.entityId);
                if (!applied && dispatched) {
                    await delay(1200);
                    applied = await options.verify(action, team, actor.entityId);
                }
                if (applied) {
                    if (action === 'disband' && api.onTeamDisbanded) api.onTeamDisbanded(team);
                    activeTeam = null;
                    currentId = null;
                    showNotice(section, title + ZoiPopText(' 처리가 완료되었습니다.'), '');
                    returnToPhoneHome(section);
                    return;
                }
            } else {
                if (!dispatched && options.isOpen) {
                    try {
                        if (await options.isOpen()) {
                            showNotice(section, '', '');
                            returnToPhoneHome(section);
                            return;
                        }
                    } catch (error) {
                        console.warn('[ZoiPop] ' + title + ' 조회 실패:', error);
                    }
                }
                if (dispatched) {
                    showNotice(section, title + ZoiPopText(' 요청을 보냈습니다.'), '');
                    returnToPhoneHome(section);
                    return;
                }
            }
            if (options.timeout) throw new Error(options.timeout(dispatched));
            console.warn('[ZoiPop] Lua 응답을 확인하지 못했습니다.', token);
            showNotice(section, title + ZoiPopText('이 열리지 않았다면 새로고침한 뒤 다시 시도해 주세요.'), '');
        } catch (error) {
            showNotice(section, errorText(error), 'error');
        } finally {
            endAction();
        }
    }

    function returnToPhoneHome(section) {
        if (typeof engine === 'undefined' || typeof engine.call !== 'function') {
            showNotice(section, ZoiPopText('휴대폰 홈으로 돌아가는 게임 UI 연결을 사용할 수 없습니다.'), 'error');
            return;
        }
        closePhoneApp();
    }

    function subscribe(name, handler) {
        try {
            if (window.inzoi && inzoi.event && typeof inzoi.event.on === 'function') {
                inzoi.event.on(name, handler);
                return true;
            }
            console.warn('[ZoiPop] inzoi.event.on 미지원', name);
        } catch (error) {
            console.warn('[ZoiPop] 이벤트 등록 실패', name, error);
        }
        return false;
    }

    replyEvents = subscribe('lua_message.zoipop_reply', receiveReply);
    communityReplyEvents = subscribe('lua_message.zoipop_community_reply', function (data) {
        var reply = messageContent(data);
        var value = reply && reply.value;
        if (pendingCommunity && typeof value === 'string' && value.indexOf(pendingCommunity.prefix) === 0) {
            pendingCommunity.resolve(value);
        }
    });
    subscribe('lua_message.zoipop_possessed', function (data) {
        var event = messageContent(data);
        var id = idValue(event && event.entity_id);
        console.log('[ZoiPop] possession received', id);
        // A read-only vacancy check for the previous Zoi can finish immediately.
        if (id > 0 && id !== displayedId && pendingReply && pendingReply.prefix.indexOf('vacancy_') === 0) {
            pendingReply.resolve(null);
        }
        onPossessed(id);
    });

    return {
        api: api,
        get displayedId() { return displayedId; },
        get refreshingOrActing() { return loading || opening; },
        get busy() { return loading || opening || confirmation.isOpen; },
        refresh: refresh,
        back: function () { returnToPhoneHome('profile'); }
    };
};
