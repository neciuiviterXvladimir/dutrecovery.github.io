---
name: medical-content-review
description: Scientific verification of rehabilitation and physiotherapy content before publication. Use when writing or editing any clinical text - exercise rationale, programme descriptions, expected results, safety and red-flag information, contraindications, informed consent, marketing claims, FAQs or bibliographies - or when adding, checking or formatting a reference. Prioritises PubMed, PEDro and NICE; verifies DOIs and PMIDs; grades evidence strength; flags unsupported claims; never fabricates citations; marks content that needs sign-off by a qualified physiotherapist.
---

# Medical content review

The site sells rehabilitation programmes to patients and students. Clinical statements on it
must be true, sourced and proportionate to the evidence.

## Absolute rules

1. **Never fabricate a citation, author, year, journal, DOI, PMID, statistic or quote.** If you
   cannot verify a reference, say "unverified" and leave it out of published text.
2. Every number shown to users needs a source, for example "pain −15/100 vs no treatment",
   "intradiscal pressure 0.5 MPa standing", or "60–70 % of herniations regress".
3. Do not state or imply that a programme cures, guarantees results, or replaces medical
   assessment.
4. Anything about diagnosis, red flags, contraindications, medication or surgery is **flagged
   for physiotherapist review** before publication, even if well sourced.

## Source priority

1. **Clinical guidelines**:
   - NICE NG59 (*Low back pain and sciatica in over 16s*);
   - national or professional guidelines (APTA/JOSPT CPGs, NASS);
   - WHO 2020 physical activity guideline.
2. **Systematic reviews and meta-analyses**: Cochrane; reviews indexed in PubMed or rated on
   PEDro.
3. **Randomised controlled trials**: check the PEDro score. 6–10/10 is good, 4–5 fair, below 4
   poor.
4. **Cohort and biomechanical studies**: acceptable for mechanisms (for example intradiscal
   pressure, Wilke 1999), not for treatment efficacy.
5. **Textbooks**: acceptable for anatomy and technique, not for efficacy claims.

Tools:
- Search with the PubMed MCP server if it is connected. Otherwise use
  `https://pubmed.ncbi.nlm.nih.gov/?term=...`, `https://pedro.org.au/`,
  `https://www.nice.org.uk/guidance/ng59` and `https://doi.org/<doi>`.
- If none of these are reachable, report that verification could not be done. Do not guess.

## Verifying a reference

For each reference check, and record:
- [ ] DOI resolves at doi.org to the same title and authors, **or** the PMID resolves on PubMed.
- [ ] Authors, year, journal, volume, pages and title match exactly.
- [ ] The cited paper actually supports the specific sentence (read at least the abstract;
      for numbers, the results).
- [ ] Not retracted (PubMed shows retraction notices).
- [ ] Population matches the claim (for example lumbar radiculopathy vs non-specific LBP).

Format: Vancouver-style, numbered in order of first use, with DOI when available:
`Hayden JA, Ellis J, Ogilvie R, et al. Exercise therapy for chronic low back pain. Cochrane Database Syst Rev. 2021;9:CD009790. doi:10.1002/14651858.CD009790.pub2`

## Grading evidence in the text

| Grade | Basis | Wording to use |
|---|---|---|
| Strong | consistent guideline recommendation or high-quality SR/meta-analysis | "is recommended", "reduces …" |
| Moderate | SR with some inconsistency, or good RCTs | "can reduce", "is likely to help" |
| Limited | single RCT, small or low-quality studies | "may help", "early evidence suggests" |
| Mechanistic or expert | biomechanics, physiology, consensus | "is thought to", "is used because" |
| None | no study found | do not state as fact; rephrase as rationale, or remove |

Effect sizes are stated with the comparison and the population, for example
"about 15 points on a 0–100 pain scale compared with no treatment, in chronic low back pain [n]".

## Unsupported-claim scan

Search new text for these words and phrases, and either justify each with a reference or
rewrite it:
- "cure", "heal the hernia", "guaranteed", "100 %", "permanent";
- "clinically proven" (only with a cited trial of this exact programme);
- "pushes the disc back", "realigns the vertebra", "detox";
- any percentage, number of patients, success rate or testimonial.

## Safety and contraindications (always present)

Programme pages and exercise pages must contain:
- **Red flags** that mean stop and seek urgent care: saddle anaesthesia, new bladder or bowel
  dysfunction, progressive leg weakness, unexplained weight loss, fever, history of cancer,
  significant trauma.
- **Stop rules** during exercise: symptoms that spread further down the leg (peripheralisation),
  sharp pain, numbness or weakness increasing.
- **Contraindications or caution** for the specific exercise: for example flexion-based stretches
  in acute flexion-intolerant disc herniation; loaded exercises after recent surgery;
  osteoporosis; pregnancy.
- A clear statement that the content is educational and does not replace individual assessment.

## Review output

Return a table:

| Location | Claim / reference | Status (verified / weak / unsupported / fabricated?) | Evidence grade | Action |
|---|---|---|---|---|

Then add a **Needs physiotherapist sign-off** list, naming each passage. Do not mark content
"approved for publication" yourself. Only the qualified physiotherapist can do that.
