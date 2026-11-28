function Base({ className, children }) {
    return (<svg viewBox="0 0 24 24" className={className ?? 'h-6 w-6'} aria-hidden="true" fill="none">
      {children}
    </svg>);
}
const stroke = {
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
};
export function IconWeek(props) {
    return (<Base {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" {...stroke}/>
      <path d="M3.5 9.5h17M8 3.5v3.5M16 3.5v3.5" {...stroke}/>
    </Base>);
}
export function IconCalendar(props) {
    return (<Base {...props}>
      <path d="M5 7h14M5 12h14M5 17h14" {...stroke}/>
      <path d="M8 7v.01M8 12v.01M8 17v.01" {...stroke}/>
    </Base>);
}
export function IconMembers(props) {
    return (<Base {...props}>
      <circle cx="9" cy="9" r="2.2" {...stroke}/>
      <circle cx="16" cy="9.5" r="1.8" {...stroke}/>
      <path d="M4.8 18.5c.6-2.4 2.3-3.6 4.2-3.6s3.6 1.2 4.2 3.6M14 15.2c1.3-.4 2.6.1 3.4 1.3.7 1 .9 2 .9 2" {...stroke}/>
    </Base>);
}
export function IconAdmin(props) {
    return (<Base {...props}>
      <path d="M4 8h16M4 12h16M4 16h16" {...stroke}/>
      <circle cx="9" cy="8" r="1.7" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="12" r="1.7" fill="currentColor" stroke="none"/>
      <circle cx="8" cy="16" r="1.7" fill="currentColor" stroke="none"/>
    </Base>);
}
export function IconChevron({ direction }) {
    return (<Base className="h-5 w-5">
      <path d={direction === 'left' ? 'M14 6 L8 12 L14 18' : 'M10 6 L16 12 L10 18'} {...stroke}/>
    </Base>);
}
export function IconUp() {
    return (<Base className="h-5 w-5">
      <path d="M6 14 L12 8 L18 14" {...stroke}/>
    </Base>);
}
export function IconDown() {
    return (<Base className="h-5 w-5">
      <path d="M6 10 L12 16 L18 10" {...stroke}/>
    </Base>);
}
export function IconSun() {
    return (<Base className="h-5 w-5">
      <circle cx="12" cy="12" r="3.2" {...stroke}/>
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" {...stroke}/>
    </Base>);
}
export function IconMoon() {
    return (<Base className="h-5 w-5">
      <path d="M15 3.8A7.2 7.2 0 1 0 20.2 14 5.6 5.6 0 0 1 15 3.8z" {...stroke}/>
    </Base>);
}
