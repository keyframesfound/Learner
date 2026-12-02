# Importing questions from a CSV

Teachers import MCQs on the **Questions** screen (`/teach/questions`) with
**Import questions from CSV → paste a sheet or choose a file**. One row becomes
one MCQ block in the selected chapter. The same panel has a **Copy agent prompt**
button, so an AI agent can be handed the exact format.

The contract lives in `lib/question-csv.ts` (`CSV_COLUMNS`, `parseQuestionCsv`,
`AGENT_PROMPT`) and is parsed by `lib/csv.ts`. Change the format there and the
parser, the on-screen help and the agent prompt all move together.

## Columns

```
prompt,option_a,option_b,option_c,option_d,option_e,answer,why,code,level
```

| column | required | notes |
| --- | --- | --- |
| `prompt` | yes | question stem, one idea per item |
| `option_a` … `option_e` | a and b minimum | fill in order; leave `option_e` blank for four options |
| `answer` | yes | letter `A`–`E`, or the exact text of the right option |
| `why` | yes | one line on why the answer is right |
| `code` | no | snippet for the question; keep it in **one** quoted cell |
| `level` | no | `recognize` (default), `recall`, `apply`, `construct` |

Header row is optional. Without one, columns are read in the order above.
Header names are matched loosely: `question`/`stem` for prompt, `a`–`e` for
options, `correct`/`key` for answer, `explanation` for why, `difficulty` for
level.

## Rules the importer enforces

- At least options a and b, filled with no gaps.
- `answer` must point at an option that has text.
- `why` must not be empty — same rule as the editor.
- Identical stems are skipped, both inside the file and against questions
  already in the chapter.
- Rows that fail are reported by row number and the rest still import.
- The whole import is one transaction: it either lands or it does not.
- Limits: 400 000 characters, 500 rows per import.

## Example

```csv
prompt,option_a,option_b,option_c,option_d,option_e,answer,why,code,level
"Which Python type stores an ordered, mutable sequence of items?",tuple,list,set,dict,,B,Only a list is both ordered and mutable; tuples are immutable and sets are unordered.,,recall
What does this code print?,5,6,56,TypeError,,B,"a is 5, so a + 1 prints 6.","a = 5
print(a + 1)",apply
```

Quote any cell containing a comma, a quote or a line break; write a quote inside
a quoted cell as `""`.
