# Updating Meridian

## Hosted workflow

[Refresh and publish Meridian](https://github.com/isaiah-henry/Meridian/actions/workflows/financials.yml) runs on GitHub-hosted Linux runners. The hosted version is independent of any local computer. The live [coverage CSV](https://isaiah-henry.github.io/Meridian/coverage.csv) includes the latest trading session, headline and results check times, plus dated analyst coverage and source links.

- At 00:37 UTC and every three hours thereafter, GitHub schedules a refresh. It can start later during busy periods. Use **Run workflow** on main for a manual run.
- Each refresh checks daily bars for a new file and updates headlines. The runner rechecks SEC Company Facts and Lician availability once per UTC day after success, with retries on later runs after failure. Estimize cards request data when viewed. Index membership, supplemental historical observations, archived guidance and the Estimize coverage review are maintained separately.
- The cache holds only three public JSON data files and timing information. A new run restores the latest cache for the roster. After cache eviction the checked-in baseline is used. A push to main rebuilds the site without contacting the feeds.
- An unavailable feed retains its prior snapshot. A partial refresh produces a warning. If all attempted feeds fail or validation fails, Pages keeps the previous deployment. Check the run log for the affected feeds. A publication date can lag the last successful check.
- The build has read access to repository contents. Only the deploy job receives Pages deployment permissions. The SEC user agent is passed as an encrypted repository secret to the refresh step. No local configuration or private state folder is included in the Pages artifact.

## Monthly backups

Once per UTC month, the first successfully deployed build with a current, error-free refresh and changed observations saves the published HTML, coverage CSV and three data files on main. The commit title is `Archive Meridian data for YYYY-MM`. Price changes, new headlines, financial results or changes in analyst coverage qualify. Changes to timestamps alone do not. If a refresh fails, the next eligible run can retry.

Only the snapshot job receives repository write access. It receives five public files from the build, runs after deployment and uses the temporary GitHub Actions token. The push does not trigger another deployment. A concurrent edit to main will prevent the push from overwriting newer work. Pull main before making local changes.

These commits provide recent recovery data if the Actions cache is lost. They also create regular repository activity. Check the [workflow history](https://github.com/isaiah-henry/Meridian/actions/workflows/financials.yml) if no backup appears for a month. GitHub still controls its inactivity and free usage policies.

## Controls

To pause updates, set the Actions variable MERIDIAN_DISABLED to true. To resume, remove that variable and run the workflow on main. GitHub can [disable scheduled workflows after 60 days of repository inactivity](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows). Use **Enable workflow** on the Actions page if needed.

Forks do not deploy automatically. To host your own copy, review the provider terms, choose GitHub Actions in Pages settings, change the repository check in .github/workflows/financials.yml to your own public repository, and add SEC_USER_AGENT as a repository secret. Use a project name followed by a valid email for SEC requests. Leave it unset to retain the included company statements.

## Rebuild on another Mac or Linux host

Use Python 3.12 in a virtual environment and Node 22 or newer. Keep the private state folder outside the published directory. For SEC access place a project name followed by a contact email on one line in the private file `../.meridian/sec-contact` with mode 600, or supply SEC_USER_AGENT through a secret manager. Without a contact, the job retains existing issuer data. Never commit the private folder.

```sh
python3 -m pip install --only-binary=:all: duckdb==2.0.1
python3 data/sync.py --local ../.meridian --verify
```

Optionally specify one or more jobs after the options using `prices news statements consensus`. Use `--force` to bypass the local time checks. Use `--output /absolute/path/Meridian-Nova.html` to replace a second copy and its adjacent coverage CSV. The orchestrator stages changes and runs both Node test suites before replacing files. A failing source keeps its prior snapshot, other successful local jobs can still publish, and failures return a nonzero exit code. Failed validation prevents publication.
