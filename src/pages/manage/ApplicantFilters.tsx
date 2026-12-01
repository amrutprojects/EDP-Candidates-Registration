import SearchableSelect from '../../components/SearchableSelect';
import type { ListFilterOptions } from '../../types';

/* What the Applications list is filtered by; '' = all. Name and mobile match a part, the others exactly. */
export interface ApplicantFilterValues {
  name: string;
  mobile: string;
  district_id: string;
  caste_id: string;
  technology: string;
  centre_id: string;
  college: string;
}
export const NO_FILTERS: ApplicantFilterValues = {
  name: '',
  mobile: '',
  district_id: '',
  caste_id: '',
  technology: '',
  centre_id: '',
  college: '',
};
export const anyFilter = (f: ApplicantFilterValues) => Object.values(f).some((v) => v.trim() !== '');

function Choice({
  label,
  all,
  value,
  options,
  onChange,
}: {
  label: string;
  all: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select className="inp" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
const byId = (list: { id: string; name: string }[] | undefined) => (list ?? []).map((x) => ({ value: x.id, label: x.name }));

/*
 * The Applications list's filters. The choices come from GET /manage/filters (College Name: the names candidates typed,
 * searchable). Every filter is applied by the server, together with the others, before the list is paged.
 */
export default function ApplicantFilters({
  value,
  options,
  failed,
  canClear,
  onChange,
  onClear,
}: {
  value: ApplicantFilterValues;
  /* null = not loaded (yet); `failed` = they could not be. */
  options: ListFilterOptions | null;
  failed: boolean;
  /* Something narrows the list (these filters, the search, a stage or follow-up): Clear filters shows every student again. */
  canClear: boolean;
  onChange: (patch: Partial<ApplicantFilterValues>) => void;
  onClear: () => void;
}) {
  return (
    <div className="filters" role="group" aria-label="Filters">
      <div className="filters-grid">
        <label>
          Name
          <input
            className="inp"
            type="search"
            maxLength={100}
            autoComplete="off"
            value={value.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </label>
        <label>
          Mobile No.
          {/* Digits only; of a pasted +91 number, the last ten. */}
          <input
            className="inp"
            type="search"
            inputMode="numeric"
            autoComplete="off"
            value={value.mobile}
            onChange={(e) => onChange({ mobile: e.target.value.replace(/\D/g, '').slice(-10) })}
          />
        </label>
        <Choice
          label="District"
          all="All districts"
          value={value.district_id}
          options={byId(options?.districts)}
          onChange={(v) => onChange({ district_id: v })}
        />
        <Choice
          label="Category"
          all="All categories"
          value={value.caste_id}
          options={byId(options?.categories)}
          onChange={(v) => onChange({ caste_id: v })}
        />
        <Choice
          label="Technology"
          all="All technologies"
          value={value.technology}
          options={(options?.technologies ?? []).map((t) => ({ value: t.code, label: t.name }))}
          onChange={(v) => onChange({ technology: v })}
        />
        <Choice
          label="Centre"
          all="All centres"
          value={value.centre_id}
          options={byId(options?.centres)}
          onChange={(v) => onChange({ centre_id: v })}
        />
        <SearchableSelect
          label="College Name"
          all="All colleges"
          placeholder="All colleges (type to search)"
          value={value.college}
          options={options?.colleges ?? []}
          onChange={(v) => onChange({ college: v })}
        />
      </div>
      <div className="filters-foot">
        {failed ? <span className="err">Could not load the filter choices. Choose Refresh to try again.</span> : null}
        <span className="spacer" />
        <button type="button" className="btn ghost sm" onClick={onClear} disabled={!canClear}>
          Clear filters
        </button>
      </div>
    </div>
  );
}
