# Difa3 (دفاع) — your AI jury, before the real one

**Track:** Super Intelligence for Education & Future Skills

## Problem
Every Tunisian student ends their degree with a PFE defense: 15 minutes in front of a jury that hunts for the weak points of their work. Universities teach the content, but nobody trains the skill that decides that moment: explaining your own work under pressure, often in French or English. The same skill decides job interviews and pitches. Today students rehearse alone, in front of a mirror or a friend outside their field. Generic chatbots don't read their report and don't think like a jury.

## Solution
Difa3 is an AI jury that trains students before the real one:
1. **Reads your report:** the student uploads their PFE report and slides; the AI finds the weak points a jury will attack (method, choices, limits).
2. **Three AI jurors question you by voice:** a technical expert, a methodologist and an industry professional, with follow-up questions where the answer is weak.
3. **Feedback on what matters:** correctness, structure and how honestly limits are handled first; then delivery (filler words, pace, clarity). Explained in French, English or Darija.
4. **Train again:** a learner model tracks weak skills and builds the next session around them.

## How AI is integrated
- **Speech-to-text** (Whisper-class model) transcribes the student's spoken answers (FR/EN).
- **Retrieval-augmented generation (RAG):** the report is chunked and embedded; jurors' questions are grounded in the student's own chapters.
- **LLM juror personas** with field-specific question banks generate questions and follow-ups.
- **Rubric-based LLM scoring** (rubric to be built with Tunisian professors) grades substance; audio features measure pace and filler words.
- **Learner model** (knowledge tracing) picks the next session's focus.
- **Text-to-speech** gives each juror a voice.
- **Responsible AI:** reports and recordings stay private; no emotion or facial "confidence" scoring.

## Roadmap & impact
Start with PFE defenses, then job interviews and pitches, through university career centers. Success measure: jury score and self-reported confidence, before and after training.
