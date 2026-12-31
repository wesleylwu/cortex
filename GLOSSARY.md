# Cortex

Cortex helps students study from materials they select in Canvas or upload directly.

## Language

### Course materials

**Resource**:
An individual item a student can select for study, such as a Canvas page, a slide deck, an uploaded file, or pasted notes.
_Avoid_: Attachment, module

**Nested resource**:
A **resource** linked from another **resource**. A page and the slides it links to are separate resources that students can select independently.
_Avoid_: Subpage

**Selection**:
The set of **resources** a student has chosen for a **study guide**. A Canvas selection comes from one **course**. A resource counts once even if the student selects it through several links.
_Avoid_: Queue, batch

**Selection review**:
Confirmation of the material from a **selection** that will be used to create a **study guide**, including any omissions.

**Source**:
A **resource** whose content contributed to a **study guide**. A selected resource that could not be read is not a source.
_Avoid_: Selection

**Source revision**:
The particular state of a **source** used for a **guide version**. A professor may replace a file at the same link, leaving an earlier guide based on a different revision.
_Avoid_: Source link

### Study guides

**Study guide**:
A structured synthesis of selected course materials for review, with **citations** to the original materials.
_Avoid_: Summary, report

**Guide template**:
A starting set of choices for the structure, level of detail, and content of a **study guide** in the Canvas extension. Students can adjust these choices before generation.
_Avoid_: Guide type

**Notes**:
A **study guide** format for reviewing related ideas with short explanations grouped by topic.

**Cheat sheet**:
A **study guide** format for quickly looking up key facts, terms, and formulas.

**Original guide**:
The first generated version of a **study guide**, preserved through student edits and section regeneration.
_Avoid_: Latest draft

**Guide version**:
A saved state of a **study guide**. Updating the **selection** can produce a new version while keeping the previous one available.
_Avoid_: Separate guide

**Citation**:
A reference connecting part of a **study guide** to the **source** that supports it, including the page or slide when available.
_Avoid_: Footnote

**Supporting excerpt**:
The passage from a **source** that a **citation** presents as evidence for a claim.
_Avoid_: Paraphrase

**Citation verification**:
The check that a **citation** points to the correct **source revision** and that the evidence supports the associated claim.
_Avoid_: Link validation

**Personal note**:
A student's own commentary on a **study guide**, distinct from the guide's text and its **sources**.
_Avoid_: Study instructions

**Study instructions**:
Optional directions from a student about how to tailor a **study guide**.
_Avoid_: Prompt

**Supplemental explanation**:
An optional explanation in a **study guide** that draws on knowledge beyond the selected course materials.
_Avoid_: Course content

### Studying

**Academic term**:
The period in which a student takes a group of courses, such as Winter 2027.

**Course**:
A class taken in one **academic term**. Taking the same class again in another term creates a separate course.

**Study workspace**:
The place where a student creates, organizes and reads **study guides**.

**Library**:
The collection of a student's saved **study guides** and **folders**.

**Folder**:
A named place a student creates in the **library** to hold **study guides**. A guide can live directly in the library or in one folder.

**Reading progress**:
How far a student has read in a **study guide**, including where they left off.
_Avoid_: Mastery

**Study progress**:
A student's own assessment of which sections of a **study guide** they understand and which need review.
_Avoid_: Reading progress, test score
