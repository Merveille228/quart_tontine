import { useMemo, useState } from 'react';
import { cleanName, sameName } from '../lib/errors';
import { placedMembers, sortMembers } from '../lib/members';
import { buildExample } from '../example/fixture';
import { TontineContext } from './context';
export function ExampleProvider({ children }) {
    const [bundle, setBundle] = useState(() => buildExample(new Date()));
    const [notice, setNotice] = useState(null);
    const [identity, setIdentity] = useState(null);
    const [identityPrompt, setIdentityPrompt] = useState(false);
    const [skipped, setSkipped] = useState(false);
    const [admin, setAdmin] = useState(true);
    const value = useMemo(() => {
        return {
            path: '/exemple',
            loading: false,
            missing: false,
            error: null,
            notice,
            clearNotice: () => setNotice(null),
            offline: false,
            fromCache: false,
            realtime: 'live',
            tontine: bundle.tontine,
            members: sortMembers(bundle.members),
            payments: bundle.payments,
            payouts: bundle.payouts,
            isAdmin: admin,
            selfName: identity?.name ?? null,
            selfMemberId: identity?.memberId ?? null,
            identityPrompt,
            skipped,
            reload: async () => { },
            selectMember(memberId) {
                const member = bundle.members.find((entry) => entry.id === memberId);
                if (!member) return false;
                setIdentity({ memberId: member.id, name: member.name });
                setIdentityPrompt(false);
                setSkipped(false);
                return true;
            },
            async join(name) {
                const cleaned = cleanName(name);
                if (cleaned.length < 1 || cleaned.length > 40) {
                    setNotice('Le nom doit contenir entre 1 et 40 caractères.');
                    return false;
                }
                const existing = bundle.members.find((member) => sameName(member.name, cleaned));
                let selected = existing;
                if (!existing && !bundle.tontine.join_open) {
                    setNotice('Les inscriptions sont fermées.');
                    return false;
                }
                if (!existing) {
                    if (bundle.members.length >= 80) {
                        setNotice('Nombre maximum de membres atteint.');
                        return false;
                    }
                    const member = {
                        id: `local-${crypto.randomUUID()}`,
                        tontine_id: bundle.tontine.id,
                        name: cleaned,
                        position: null,
                        created_at: new Date().toISOString(),
                    };
                    selected = member;
                    setBundle((prev) => ({ ...prev, members: [...prev.members, member] }));
                }
                setIdentity({ memberId: selected.id, name: selected.name });
                setIdentityPrompt(false);
                setSkipped(false);
                return true;
            },
            skipJoin() {
                setSkipped(true);
                setIdentityPrompt(false);
            },
            reopenJoin() {
                setSkipped(false);
                setIdentity(null);
                setIdentityPrompt(true);
            },
            togglePayment(memberId, weekIndex, paid) {
                setBundle((prev) => {
                    const payments = prev.payments.filter((payment) => !(payment.member_id === memberId && payment.week_index === weekIndex));
                    if (paid) {
                        payments.push({
                            id: `local-pay-${memberId}-${weekIndex}`,
                            tontine_id: prev.tontine.id,
                            member_id: memberId,
                            week_index: weekIndex,
                            paid_at: new Date().toISOString(),
                        });
                    }
                    return { ...prev, payments };
                });
            },
            isPaymentPending() {
                return false;
            },
            togglePayout(weekIndex, done) {
                setBundle((prev) => {
                    const payouts = prev.payouts.filter((payout) => payout.week_index !== weekIndex);
                    if (done) {
                        payouts.push({
                            id: `local-out-${weekIndex}`,
                            tontine_id: prev.tontine.id,
                            week_index: weekIndex,
                            paid_at: new Date().toISOString(),
                        });
                    }
                    return { ...prev, payouts };
                });
            },
            isPayoutPending() {
                return false;
            },
            async saveSettings(settings) {
                setBundle((prev) => ({
                    ...prev,
                    tontine: { ...prev.tontine, ...settings, deadline_time: settings.deadline_time },
                }));
                setNotice('Réglages enregistrés sur cet appareil.');
                return true;
            },
            async setJoinOpen(open) {
                setBundle((prev) => ({ ...prev, tontine: { ...prev.tontine, join_open: open } }));
                return true;
            },
            async setPushEnabled(enabled) {
                setBundle((prev) => ({ ...prev, tontine: { ...prev.tontine, push_enabled: enabled } }));
                return true;
            },
            async saveReminderSettings(settings) {
                setBundle((prev) => ({ ...prev, tontine: { ...prev.tontine, ...settings } }));
                setNotice('Réglages des rappels enregistrés sur cet appareil.');
                return true;
            },
            async sendReminderNow() {
                setNotice('Exemple local : aucun rappel n’a été envoyé.');
            },
            async sendTestNotification() {
                setNotice('Exemple local : aucune notification n’a été envoyée.');
            },
            async addMember(name) {
                const cleaned = cleanName(name);
                if (cleaned.length < 1 || cleaned.length > 40) {
                    setNotice('Le nom doit contenir entre 1 et 40 caractères.');
                    return;
                }
                if (bundle.members.some((member) => sameName(member.name, cleaned))) {
                    setNotice('Ce nom est déjà dans la tontine.');
                    return;
                }
                const position = nextPosition(bundle.members);
                const member = {
                    id: `local-${crypto.randomUUID()}`,
                    tontine_id: bundle.tontine.id,
                    name: cleaned,
                    position,
                    created_at: new Date().toISOString(),
                };
                setBundle((prev) => ({ ...prev, members: [...prev.members, member] }));
            },
            async placeMember(id) {
                const position = nextPosition(bundle.members);
                setBundle((prev) => ({
                    ...prev,
                    members: prev.members.map((member) => (member.id === id ? { ...member, position } : member)),
                }));
            },
            async removeMember(id) {
                setBundle((prev) => {
                    const kept = prev.members.filter((member) => member.id !== id);
                    const placed = placedMembers(kept);
                    const positions = new Map(placed.map((member, index) => [member.id, index + 1]));
                    return {
                        ...prev,
                        members: kept.map((member) => positions.has(member.id) ? { ...member, position: positions.get(member.id) } : member),
                        payments: prev.payments.filter((payment) => payment.member_id !== id),
                    };
                });
            },
            async moveMember(id, direction) {
                setBundle((prev) => {
                    const ordered = placedMembers(prev.members);
                    const index = ordered.findIndex((member) => member.id === id);
                    const target = index + direction;
                    if (index < 0 || target < 0 || target >= ordered.length)
                        return prev;
                    const next = [...ordered];
                    const [item] = next.splice(index, 1);
                    if (!item)
                        return prev;
                    next.splice(target, 0, item);
                    const positions = new Map(next.map((member, position) => [member.id, position + 1]));
                    return {
                        ...prev,
                        members: prev.members.map((member) => positions.has(member.id) ? { ...member, position: positions.get(member.id) } : member),
                    };
                });
            },
            async resetCycle() {
                setBundle((prev) => ({ ...prev, payments: [], payouts: [] }));
                setNotice('Cotisations et remises effacées sur cet appareil.');
            },
            example: { admin, setAdmin },
        };
    }, [admin, bundle, identity, identityPrompt, notice, skipped]);
    return <TontineContext.Provider value={value}>{children}</TontineContext.Provider>;
}
function nextPosition(members) {
    return placedMembers(members).reduce((max, member) => Math.max(max, member.position ?? 0), 0) + 1;
}
