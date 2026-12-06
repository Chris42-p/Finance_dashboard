# Compliance control matrix (draft)

**Status:** first draft written by Claude on 2026-12-06 for the owner (a GRC analyst)
to review and own. The crosswalk below is my own mapping, not the AICPA's.
Validate it against the AICPA's published TSC-to-ISO 27001/27002 mapping before
relying on it. Control titles are cited by number and short title only. The
ISO 27002 standard text is licensed and not reproduced here.

## Frameworks

| Framework | Version | Role here |
|---|---|---|
| AICPA Trust Services Criteria (TSC) | 2017, revised points of focus 2022 | What the SOC 2 report is examined against |
| COSO Internal Control – Integrated Framework | 2013, 17 principles | Basis of TSC CC1 to CC5 |
| ISO/IEC 27002 | 2022, 93 controls in 4 themes (5 Organizational, 6 People, 7 Physical, 8 Technological) | Implementation guidance for each control |
| CIS Benchmarks + AWS Foundational Security Best Practices | current in Security Hub | Infrastructure hardening baseline |
| OWASP ASVS | latest release, check owasp.org | Application security requirements |

## Scope (to decide, FD-030)

- **Trust Services Categories:** Security (required). Proposed: Confidentiality
  and Privacy (personal financial data), Availability (optional).
- **Report type:** Type I first, then Type II over an observation period.
- **System boundary:** frontend (S3/CloudFront), API (ECS), scraper (ECS
  scheduled), RDS PostgreSQL, Cognito, supporting AWS security services, CI/CD.
- **Subservice organisation:** AWS, carve-out method. Physical controls
  (CC6.4, CC6.5 physical, ISO 27002 7.x) are inherited from AWS. Get AWS's
  SOC 2 report from AWS Artifact and record the complementary subservice
  organisation controls (CSOCs) it assumes.
- **CUECs:** controls end users must perform (for example, protecting their own
  credentials and enabling MFA). List them in the system description.

## How to read the matrix

- **Status:** `In code` = something exists in this repo today (not yet tested
  or deployed). `Planned` = a ticket exists. `Policy` = needs a written policy
  or procedure, not code. `Inherited` = AWS carve-out.
- **Evidence** = what an auditor would sample.

## CC1 to CC5: entity-level controls (COSO principles)

These are mostly process and policy. For a one-person project, document
honestly how oversight and segregation of duties work. A single owner who
both changes and approves code is a known gap; compensate with automated
checks and a recorded review.

| TSC | COSO principle | ISO 27002:2022 | Implementation | Status | Evidence |
|---|---|---|---|---|---|
| CC1.1 | P1 Integrity and ethical values | 5.4 Management responsibilities, 6.4 Disciplinary process | Code of conduct, acknowledged by every person with access | Policy | Signed acknowledgements |
| CC1.2 | P2 Board oversight | 5.35 Independent review of information security | Owner acts as governance; periodic independent review (external reviewer or audit) | Policy | Review minutes |
| CC1.3 | P3 Structure, reporting lines, authority | 5.2 Roles and responsibilities, 5.3 Segregation of duties | RACI in `docs/`; IAM Identity Center permission sets per role | Policy / Planned (FD-033) | RACI, permission set export |
| CC1.4 | P4 Commitment to competence | 6.3 Awareness, education and training | Security training plan (AWS certs, PortSwigger labs) | Policy | Training records |
| CC1.5 | P5 Accountability | 5.4, 6.4 | Control owners named in this matrix | Policy | This matrix, signed off |
| CC2.1 | P13 Relevant, quality information | 5.9 Inventory of information and assets, 5.12 Classification | Asset inventory from Terraform state and AWS Config; data classification in `docs/PII.md` | Planned (IDX-023, FD-036) | Config inventory, PII register |
| CC2.2 | P14 Internal communication | 5.1 Policies, 6.3 | Policies in repo; security changes announced in PRs | Policy | Policy repo history |
| CC2.3 | P15 External communication | 5.14 Information transfer, 5.34 Privacy and PII | Privacy notice, security contact, terms of use | Policy | Published notice |
| CC3.1 | P6 Suitable objectives | 5.1, 5.31 Legal and regulatory requirements | Security objectives; PIPEDA obligations for Canadian users | Policy | Objectives doc |
| CC3.2 | P7 Identify and analyse risk | 5.7 Threat intelligence, 5.8 Infosec in project management | Risk register; STRIDE threat model per component; MITRE ATT&CK Cloud mapping | Planned (IDX-024) | Risk register, threat model |
| CC3.3 | P8 Fraud risk | 5.3, 8.2 Privileged access | Fraud scenarios in the risk register (admin misuse, data tampering) | Policy | Risk register |
| CC3.4 | P9 Significant change | 5.8, 8.32 Change management | Architecture changes need an ADR and risk review | Planned (FD-003) | ADRs |
| CC4.1 | P16 Ongoing and separate evaluations | 5.35, 5.36 Compliance with policies | Security Hub, AWS Config rules, quarterly control self-assessment | Planned | Security Hub scores, assessment log |
| CC4.2 | P17 Communicate deficiencies | 5.36, 5.27 Learning from incidents | Deficiencies tracked as tickets with owner and due date | Policy | Ticket history |
| CC5.1 | P10 Select control activities | 5.1 | This matrix | In progress | This file |
| CC5.2 | P11 General controls over technology | 8.9 Configuration management, 8.25 Secure development life cycle | Terraform-only infrastructure; CI gates | Planned (FD-036, IDX-090) | Terraform plans, CI logs |
| CC5.3 | P12 Policies and procedures | 5.1, 5.37 Documented operating procedures | Policy set plus runbooks | Policy / Planned (IDX-093) | Policies, runbooks |

## CC6: logical and physical access

| TSC | ISO 27002:2022 | Implementation | Status | Evidence |
|---|---|---|---|---|
| CC6.1 Logical access security, architecture, encryption | 5.15 Access control, 8.3 Information access restriction, 8.24 Use of cryptography, 8.27 Secure architecture | Cognito JWT check on every API route; Postgres row-level security per user; RDS, S3, logs encrypted with customer-managed KMS keys; private subnets for ECS and RDS | In code (JWT, RLS) / Planned (KMS, network). **Gap:** RLS bypass by owner role (FD-010) | RLS tests, KMS key policies, Terraform |
| CC6.2 Register and authorise users before credentials | 5.16 Identity management, 5.17 Authentication information | Cognito self sign-up with email verification; admin group assigned only by an approved request | Planned (FD-034) | Cognito config, admin access requests |
| CC6.3 Role-based access, least privilege, SoD, removal | 5.18 Access rights, 8.2 Privileged access | IAM Identity Center permission sets; least-privilege ECS task roles; quarterly access review | Planned (FD-033) | Access review records, IAM Access Analyzer |
| CC6.4 Physical access | 7.1 to 7.14 | AWS data centres | Inherited | AWS SOC 2 report |
| CC6.5 Disposal of assets and data | 7.14 Secure disposal, 8.10 Information deletion | Account and data deletion flow; uploads deleted within 24 h of processing; S3 lifecycle rules | Planned (IDX-013, IDX-023) | Deletion test results, lifecycle config |
| CC6.6 Protection from outside threats | 8.20 Network security, 8.21 Network services, 8.22 Segregation of networks, 8.5 Secure authentication | WAF with managed rules and rate limit; ALB HTTPS only; security groups; API rate limiting; MFA | In code (rate limit, helmet headers) / Planned (WAF, TLS) | WAF logs, SG rules |
| CC6.7 Restrict transmission and movement of data | 8.24 Cryptography, 5.14 Information transfer, 8.12 Data leakage prevention | TLS 1.2+ everywhere; `rds.force_ssl`; no card or account numbers stored; log redaction | In code (auth header redaction) / Planned (IDX-055, TLS) | TLS scans, redaction unit tests |
| CC6.8 Prevent and detect malicious software | 8.7 Protection against malware, 8.19 Installation of software on operational systems | Immutable container images; ECR and Trivy image scans; GuardDuty Runtime Monitoring; upload scanning | Planned (IDX-053, IDX-090) | Scan reports, GuardDuty findings |

## CC7: system operations

| TSC | ISO 27002:2022 | Implementation | Status | Evidence |
|---|---|---|---|---|
| CC7.1 Detect configuration changes and vulnerabilities | 8.8 Technical vulnerabilities, 8.9 Configuration management | AWS Config with CIS/FSBP rules; Dependabot; Trivy; Checkov on Terraform | Planned | Config compliance history, scan reports |
| CC7.2 Monitor for anomalies | 8.15 Logging, 8.16 Monitoring activities | CloudTrail (all regions, log file validation); GuardDuty; Security Hub; CloudWatch alarms; JSON logs with request ids | In code (request ids) / Planned | CloudTrail, alarm history |
| CC7.3 Evaluate security events | 5.25 Assessment of events | Triage procedure; severity matrix; ATT&CK technique tagging | Policy | Triage log |
| CC7.4 Respond to incidents | 5.24 Incident planning, 5.26 Response, 5.28 Collection of evidence | Incident response plan; runbooks (leaked secret, data exposure); breach notification under PIPEDA | Policy / Planned (IDX-093) | IR plan, tabletop records |
| CC7.5 Recover from incidents | 5.27 Learning from incidents, 5.29 Infosec during disruption | Post-incident reviews; restore runbook | Policy | Post-mortems |

## CC8 and CC9

| TSC | ISO 27002:2022 | Implementation | Status | Evidence |
|---|---|---|---|---|
| CC8.1 Change management | 8.32 Change management, 8.25 SDLC, 8.28 Secure coding, 8.29 Security testing, 8.31 Separation of environments, 8.4 Access to source code | Protected main branch; PR review; CI (lint, tests, SAST, SCA, IaC scan, ZAP baseline); separate dev and prod accounts; deploy only from CI with OIDC | Planned (IDX-090, IDX-091, FD-033) | PR history, CI runs, deploy logs |
| CC9.1 Business disruption risk | 5.29, 5.30 ICT readiness for continuity, 8.13 Backup, 8.14 Redundancy | RDS automated backups and point-in-time recovery; multi-AZ in prod; tested restore with RPO/RTO | Planned (IDX-083) | Restore test record |
| CC9.2 Vendor and partner risk | 5.19 Supplier relationships, 5.21 ICT supply chain, 5.22 Supplier monitoring, 5.23 Cloud services | Vendor register (AWS, data providers, GitHub); review SOC reports yearly; data-source licence review | Planned (FD-020, IDX-025) | Vendor register, SOC report reviews |

## Additional criteria, if in scope

| TSC | ISO 27002:2022 | Implementation | Status |
|---|---|---|---|
| A1.1 Capacity | 8.6 Capacity management | ECS autoscaling; CloudWatch capacity alarms | Planned |
| A1.2 Backups and environmental protection | 8.13, 8.14 | RDS backups, S3 versioning | Planned |
| A1.3 Recovery testing | 5.30 | Scheduled restore test | Planned |
| C1.1 Identify and protect confidential information | 5.12 Classification, 5.13 Labelling, 8.11 Data masking | PII register; masking of account numbers | Planned (IDX-023, IDX-055) |
| C1.2 Dispose of confidential information | 8.10 Information deletion | Retention schedule and deletion jobs | Planned |
| Privacy P1 to P8 | 5.34 Privacy and protection of PII | Notice, consent, collection limits, access and correction, disclosure, quality, monitoring; align with PIPEDA | Policy / Planned (IDX-013) |
| Processing Integrity PI1.1 to PI1.5 | 8.26 Application security requirements | Cleaning layer validation; provenance on every value; rejected rows recorded | In code (cleaning layer, provenance column) |

## Known gaps today

1. RLS is bypassed while the API connects as the table owner (FD-010).
2. No CI, so no change-management or scanning evidence exists yet.
3. Nothing deployed: no logging, monitoring or encryption evidence yet.
4. A sole owner cannot separate duties; document the compensating controls.
5. No policies written yet.
