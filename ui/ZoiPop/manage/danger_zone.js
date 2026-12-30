window.ZoiPopManageSections.dangerZone = {
    get html() { return `
        <section class="schedule-card">
            <button class="section-head" type="button" aria-expanded="true" aria-controls="danger-body">
                <span class="section-title">Danger zone</span>
                <span class="section-indicator" aria-hidden="true">&#8722;</span>
            </button>
            <div id="danger-body">
                <button class="concert-button" id="retire-button" type="button" disabled>${ZoiPopText('나만 은퇴하기')}</button>
                <button class="concert-button" id="team-disband-event-button" type="button" disabled>${ZoiPopText('팀 해체하기')}</button>
                <div class="notice" id="danger-notice" role="status" aria-live="polite"></div>
            </div>
        </section>
    `; },
    mount: function (main, api) {
        'use strict';

        var retireButton = main.querySelector('#retire-button');
        var disbandButton = main.querySelector('#team-disband-event-button');

        retireButton.addEventListener('click', function () {
            confirmAction('retire', ZoiPopText('개인 은퇴'), ZoiPopText('정말로 나 혼자서만 은퇴하시겠습니까?'));
        });
        disbandButton.addEventListener('click', function () {
            confirmAction('disband', ZoiPopText('팀 해체'), ZoiPopText('정말로 팀을 해체 하시겠습니까?'));
        });

        function confirmAction(action, title, message) {
            api.setConfirmation(message, function () {
                return api.requestIdolAction(action, title, {
                    section: 'danger',
                    requiresTeam: true,
                    verify: teamActionApplied,
                    timeout: function (dispatched) {
                        return dispatched ? title + ZoiPopText(' 요청 후 팀 변경이 확인되지 않았습니다. 새로고침해 주세요.') :
                            title + ZoiPopText(' 처리 결과를 확인하지 못했습니다. 새로고침해서 팀 상태를 확인해 주세요.');
                    }
                });
            });
        }

        async function teamActionApplied(action, team, actorId) {
            var career = await api.cli('entity.reflect', { entity_id: team.careerId });
            var entries = api.teamEntries(career);
            if (!entries) return false;
            for (var i = 0; i < entries.length; i++) {
                var entry = entries[i];
                if (!entry) continue;
                var id = api.idValue(entry.teamId === undefined ? entry.TeamId : entry.teamId);
                if (!Number.isSafeInteger(id)) return false;
                if (id !== team.teamId) continue;
                if (entry.bDisbanded || entry.disbanded || entry.Disbanded) return true;
                var members = entry.memberIds || entry.MemberIds;
                return action === 'retire' && Array.isArray(members) && members.map(api.idValue).indexOf(actorId) === -1;
            }
            return true;
        }

        return {
            lock: function (busy, activeTeam) {
                retireButton.disabled = disbandButton.disabled = busy || !activeTeam;
            }
        };
    }
};
