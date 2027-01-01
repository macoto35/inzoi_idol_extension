window.ZoiPopManageSections.teamMembers = {
    get html() { return `
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="members-body">
                <span class="section-title">${ZoiPopText('팀 멤버 추가/삭제')}</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="members-body">
                <div id="members"></div>
                <button class="concert-button is-disabled" id="member-add" type="button" disabled>${ZoiPopText('멤버 추가')}</button>
                <div class="schedule-copy" id="member-status" role="status"></div>
                <div class="notice" id="members-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
    `; },
    mount: function (main, api) {
        'use strict';

        var membersEl = main.querySelector('#members');
        var memberAdd = main.querySelector('#member-add');
        var memberStatus = main.querySelector('#member-status');
        memberAdd.addEventListener('click', function () {
            if (!api.activeTeam || !api.activeTeam.hasVacancy) return;
            api.requestIdolAction('recruit', ZoiPopText('팀 충원 창'), {
                section: 'members',
                requiresTeam: true,
                onReply: function (value, token) {
                    if (value !== token + '_full') return false;
                    api.activeTeam.hasVacancy = false;
                    memberStatus.textContent = ZoiPopText('팀 정원이 가득 찼습니다.');
                    return true;
                }
            });
        });

        function lock(busy, activeTeam) {
            var disabled = busy || !activeTeam || activeTeam.hasVacancy !== true;
            memberAdd.disabled = disabled;
            if (disabled) {
                memberAdd.classList.add('is-disabled');
            } else {
                memberAdd.classList.remove('is-disabled');
            }
            var buttons = membersEl.querySelectorAll('button');
            for (var i = 0; i < buttons.length; i++) buttons[i].disabled = busy || !activeTeam;
        }

        function renderMembers(team, activeName, currentId) {
            membersEl.innerHTML = '';
            if (!team) return;
            var names = [];
            team.memberNames = {};
            if (activeName && activeName !== ZoiPopText('현재 선택된 조이')) team.memberNames[currentId] = activeName;
            team.ids.forEach(function (id) {
                var row = document.createElement('div');
                row.className = 'member-row';
                row.innerHTML = '<div class="member-label"><div></div><div class="schedule-copy"></div></div>';
                var name = row.firstChild.firstChild;
                var isLeader = id === team.leaderId;
                var suffix = id === currentId
                    ? (isLeader ? ZoiPopText(' (활성 조이 - 리더)') : ZoiPopText(' (활성 조이)'))
                    : (isLeader ? ZoiPopText(' (리더)') : '');
                name.textContent = (id === currentId ? activeName : ZoiPopText('조이')) + suffix;
                row.firstChild.lastChild.textContent = 'zoi_id ' + id;
                if (id !== currentId && Number.isSafeInteger(id) && id > 0) {
                    var remove = document.createElement('button');
                    remove.type = 'button';
                    remove.className = 'concert-button member-remove';
                    remove.textContent = 'X';
                    remove.addEventListener('click', function () {
                        api.setConfirmation(ZoiPopText('정말 해당 멤버를 삭제 하시겠습니까?'), function () {
                            return removeMember(id);
                        });
                    });
                    row.appendChild(remove);
                    names.push(api.cli('entity.get_character_info', { entity_id: id }).then(function (info) {
                        if (info && info.name) {
                            team.memberNames[id] = info.name;
                            name.textContent = info.name + suffix;
                        }
                    }).catch(function () { /* Keep the ID when the name is unavailable. */ }));
                }
                membersEl.appendChild(row);
            });
            return Promise.all(names);
        }

        async function removeMember(id) {
            var team = api.activeTeam;
            var actor = api.currentId;
            if (!team || !Number.isSafeInteger(id) || id <= 0 || id === actor) return;
            if (!api.beginAction()) return;
            var failure = '';
            var acknowledged = false;
            var requested = false;
            try {
                api.showNotice('members', '');
                setStatus(ZoiPopText('팀 멤버 변경 중…'));
                if (await api.getPossessedEntityId() !== actor) throw new Error(ZoiPopText('선택된 조이가 바뀌었습니다.'));
                var career = await api.cli('entity.reflect', { entity_id: team.careerId });
                var liveTeam = api.getTeam(career, actor);
                var targetTeam = api.getTeam(career, id);
                if (!liveTeam || api.idValue(liveTeam.teamId === undefined ? liveTeam.TeamId : liveTeam.teamId) !== team.teamId)
                    throw new Error(ZoiPopText('활동 팀이 변경되었습니다.'));
                if (targetTeam !== liveTeam) throw new Error(ZoiPopText('현재 팀 멤버가 아닙니다.'));
                var token = ['remove', actor, Date.now(), id, team.careerId, team.teamId].join('_');
                var value = await api.sendRequest(token, 4200);
                requested = true;
                if (value === token + '_failed') throw new Error(ZoiPopText('변경 실패. ZoiPop Lua 로그를 확인해 주세요.'));
                acknowledged = value === token + '_sent';
                // Let the roster reach the client before the full refresh below.
                if (acknowledged) await api.delay(600);
            } catch (error) {
                failure = api.errorText(error);
            } finally {
                api.endAction();
                await api.refresh();
            }
            var activeTeam = api.activeTeam;
            if (actor !== api.currentId || !activeTeam || team.teamId !== activeTeam.teamId || team.careerId !== activeTeam.careerId) return;
            if (requested && activeTeam.ids.indexOf(id) === -1) {
                setStatus(ZoiPopText('팀에서 멤버를 삭제했습니다.'));
            } else {
                setStatus(failure || (acknowledged
                    ? ZoiPopText('게임에 요청했지만 멤버 목록이 바뀌지 않았습니다.')
                    : ZoiPopText('Lua 응답이 없고 명단도 그대로입니다. 새로고침해 주세요.')));
            }
        }

        async function checkVacancy(actorId) {
            var token = 'vacancy_' + actorId + '_' + Date.now();
            try {
                var value = await api.sendRequest(token, 3000);
                if (value === token + '_available') return true;
                if (value === token + '_full') return false;
            } catch (error) {
                console.warn('[ZoiPop] 팀 빈자리 조회 실패:', error);
            }
            return null;
        }

        function setStatus(message) {
            memberStatus.textContent = message;
        }

        async function update(team, activeName) {
            var names = renderMembers(team.supported ? team : null, activeName, api.currentId);
            if (!api.activeTeam) {
                setStatus(team.error || ZoiPopText('활동 팀 ID를 확인할 수 없습니다.'));
                return names;
            }
            setStatus(ZoiPopText('팀 빈자리 확인 중…'));
            team.hasVacancy = await checkVacancy(api.currentId);
            await names;
            setStatus(team.hasVacancy === true ? ZoiPopText('충원 창에서 새 멤버를 선택하고 확정해 주세요.') :
                team.hasVacancy === false ? ZoiPopText('팀 정원이 가득 찼습니다.') : ZoiPopText('빈자리를 확인하지 못했습니다. 새로고침해 주세요.'));
        }

        return {
            lock: lock,
            update: update,
            loading: function () { setStatus(ZoiPopText('멤버 확인 중…')); },
            error: function () {
                renderMembers(null);
                setStatus(ZoiPopText('멤버를 불러올 수 없습니다.'));
            }
        };
    }
};
