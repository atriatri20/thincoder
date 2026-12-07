Execute a shell command and return stdout+stderr. Never use bash as a substitute for a file scan / search / read / list / git tool — no `grep`/`ls`/`tree`/`glob`/`read`/`git`-style commands (e.g. `findstr`/`rg`/`Select-String`, `dir`/`find`, `cat`/`Get-Content`/`sed -n`, `git diff`/`git log`); those operations belong to their own tools, not bash.
{{knowledge:tool-bash}}
