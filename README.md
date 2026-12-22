# Mto Logistics · HR & Payroll System (demo)

An HR and payroll system for **Mto Logistics Ltd**, a fictional freight and warehousing company in Nairobi with 25 employees across Nairobi, Mombasa and Kisumu.

> **Demo with sample data.** Mto Logistics is not a real company. Every name, figure, KRA PIN and account number is made up and generated in code (`src/data.js`) with a seeded random generator, so the data is the same on every load.

## Features

- **Dashboard**: headcount, monthly gross payroll (with month-on-month change), staff on leave today, pending approvals, a 12-month payroll cost chart, headcount by department, upcoming leave and a statutory remittance summary (PAYE, NSSF, SHIF, Housing Levy).
- **Employees**: a searchable, sortable and filterable table with a profile drawer for each person (department, role, start date, basic pay, allowances, statutory numbers, leave balances). You can add employees and change pay with an effective month. Approved payroll months stay locked. You can also export the table to CSV.
- **Leave with a maker-checker flow**: whoever submits a request cannot approve it. Use the "Acting as" switch to approve or reject as another user. Rejections need a reason. The submit form counts working days, checks the balance and catches overlapping dates. Per-employee balances (entitlement, carried forward, taken, pending) can be exported to CSV.
- **Payroll run**: choose a month to compute every payslip and see a full register with totals and summary cards. The run then goes from Draft to Submitted to Approved & locked, again with maker-checker. You can export the register and generate a bank and M-Pesa payment file.
- **Payslips**: a clean, printable A4 payslip with earnings, deductions, the tax computation, year-to-date totals and employer contributions. Print uses dedicated print CSS, and payslips for unapproved months carry a DRAFT watermark.
- **Audit trail**: logs every action in the session (who, what, when), with search, filters and CSV export.
- Changes are saved in `localStorage`. "Reset demo data" restores the original sample data.

### Illustrative Kenyan statutory deductions

| Item | Rule used in the demo |
| --- | --- |
| PAYE | 2024 KRA monthly bands: 10% up to 24,000; 25% to 32,333; 30% to 500,000; 32.5% to 800,000; 35% above. Personal relief KES 2,400 |
| SHIF | 2.75% of gross pay |
| NSSF | 6% of pensionable pay, capped at KES 72,000 (max KES 4,320) |
| Affordable Housing Levy | 1.5% of gross pay |

Taxable pay is gross pay minus NSSF, SHIF and the Housing Levy. **These rates are illustrative only and should be checked against current KRA, SHA and NSSF rules.**

## Tech

Vite 5, React 18 and Recharts, styled with plain CSS. There is no backend and no login.

## Run it

```bash
npm install
npm run dev      # start the dev server
npm run build    # production build in dist/
npm run preview  # serve the build
```

## Credit

Built by **Blessed Masai** · [blessedmasai.inkristdesigns.tech](https://blessedmasai.inkristdesigns.tech)
