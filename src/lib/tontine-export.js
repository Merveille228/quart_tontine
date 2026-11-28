function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@]/.test(text))
        text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
}

export function createTontineCsv({ tontine, members, payments, payouts }) {
    const header = [
        'Type',
        'Semaine',
        'Bénéficiaire',
        'Membre',
        'Cotisation',
        'Date de cotisation',
        'Remise',
        'Date de remise',
    ];
    const rows = [header];
    const paidByWeekAndMember = new Map(
        payments.map((payment) => [`${payment.week_index}:${payment.member_id}`, payment]),
    );
    const payoutByWeek = new Map(payouts.map((payout) => [payout.week_index, payout]));
    const ordered = [...members]
        .filter((member) => member.position != null)
        .sort((left, right) => left.position - right.position);

    for (const member of members) {
        rows.push(['Membre', '', '', member.name, '', '', '', '']);
    }

    ordered.forEach((beneficiary, weekIndex) => {
        for (const member of ordered) {
            const payment = paidByWeekAndMember.get(`${weekIndex}:${member.id}`);
            const payout = payoutByWeek.get(weekIndex);
            rows.push([
                'Cotisation',
                weekIndex + 1,
                beneficiary.name,
                member.name,
                payment ? 'Payée' : 'En attente',
                payment?.paid_at ?? '',
                payout ? 'Remise effectuée' : 'En attente',
                payout?.paid_at ?? '',
            ]);
        }
        const payout = payoutByWeek.get(weekIndex);
        rows.push([
            'Remise',
            weekIndex + 1,
            beneficiary.name,
            '',
            '',
            '',
            payout ? 'Remise effectuée' : 'En attente',
            payout?.paid_at ?? '',
        ]);
    });

    return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
}

export function downloadTontineCsv(csv, slug) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tontine-${slug}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}
