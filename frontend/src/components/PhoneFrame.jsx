export default function PhoneFrame({ title, subtitle, children }) {
  return (
    <div className="phone">
      <div className="notch" />
      <div className="appscreen">
        <div className="appbar">
          <img src="/logotipo.png" alt="Comercial Cajina" />
          <div>
            <div className="t">{title}</div>
            <div className="s">{subtitle}</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
