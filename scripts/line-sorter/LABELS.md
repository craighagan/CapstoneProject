# Labelled lines for training a tiny line sorter

We are training a very small classifier (a table of numbers compiled into a web page) that looks at ONE sentence or bullet from a pasted high school assignment and sorts it into one of three groups:

- `job`: names something the student has to do or make, a separate piece of work. It often has NO verb. Examples: "note cards", "3 open ended questions (not yes/no)", "pgs 33-36 in the workbook, ALL exercises", "Read ch. 9-11", "Reply to TWO classmates", "Vocab quiz Friday" (they must study), "peer conference in class Tues", "a hypothesis, data table, graph and conclusion" (parts to write), "Write a 3-4 page essay on school start times" (even though it also holds a length).
- `detail`: says how the finished work must be, but is not a separate piece of work. Examples: "2-3 pages, double spaced", "MLA format", "Use at least two quotes", "Your thesis should be specific", "No outside sources", "Must be typed", "Rubric: Thesis 20, Evidence 30", "show all work", "Address one counterargument".
- `info`: everything else. Dates, points, menu text, greetings, policies, background, encouragement, explanations of the topic, links. Examples: "Due Friday 11:59 PM", "20 points", "Posted by Teacher", "Add a class comment…", "No late work", "By this point we have finished all four acts", "Email me with questions".

File format: a JSON array of assignments. Each assignment is an array of pieces in order: `[{"t": "the sentence or bullet, exactly as a student would have pasted it", "l": "job"|"detail"|"info"}, ...]`

One piece = one sentence, or one bullet or line when it is a fragment. Do not merge sentences. If a sentence holds both a job and details, it is `job`. Write the way real teachers write: abbreviations, typos, fragments, caps, numbers, odd punctuation, menu junk. Vary the wording as much as you can: the classifier learns from words, so do not repeat the same phrases. No real names.
