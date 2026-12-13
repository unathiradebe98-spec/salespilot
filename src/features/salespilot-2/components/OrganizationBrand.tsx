type OrganizationBrandProps = {
  name: string;
  logoUrl?: string | null;
  collapsed?: boolean;
  size?: number;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() || "").join("") || "CO";
}

export function OrganizationBrand({
  name,
  logoUrl,
  collapsed = false,
  size = 42,
}: OrganizationBrandProps) {
  return (
    <div className="organization-brand" title={name}>
      <div
        className={`organization-brand-symbol ${logoUrl ? "has-logo" : "is-placeholder"}`}
        style={{ width: size, height: size, minWidth: size }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt={`${name} logo`} />
        ) : (
          <span>{initials(name)}</span>
        )}
      </div>
      {!collapsed && (
        <div className="organization-brand-copy">
          <strong>{name}</strong>
          <small>COMPANY WORKSPACE</small>
        </div>
      )}
    </div>
  );
}
