# Journeys

Each journey is one task from start to finish: the screen, what the person does, and what happens. The screens are the boards in [`boards/`](boards/); names are the privacy-mode aliases.

## Media user

### Request a movie or show

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Browse | Searches "shogun" | 3 results, one not in the library |
| 2 | Browse | Presses Request on Shōgun (TV) | The request sheet opens |
| 3 | Browse | Sends the request | Shōgun shows Waiting in My requests |
| 4 | Home (admin) | Sees it under Needs you | ntfy push to admins |
| 5 | Home (admin) | Reviews the plan and approves | The download is added |
| 6 | Home | Sees "Shōgun is ready" | Play opens it in the app that has it |

### Get an account on a media app

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | My services | Sees Komga with no account | Request access |
| 2 | My services | Presses Request access | Waiting for an admin |
| 3 | Home (admin) | Approves "Komga account for user 3" | The plan creates the app user |
| 4 | Home | Gets "Your Komga account is ready" | Links to Komga in My services |
| 5 | My services · Komga | Opens Connect | Steps for the web and the app, using the default path |
| 6 | Komga | Signs in | Komga shows Access |

### Sign in to an app

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | My services | Opens Audiobookshelf | Sign in tab |
| 2 | Sign in | Reveals and copies the password | The reveal is logged |
| 3 | Paths | Copies the default path | A name first, then Tailscale, then an address |
| 4 | Connect | Follows the app steps | Signed in on the phone app |

### Rotate a password

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | My services · Audiobookshelf | Presses Rotate password | The plan: what changes, which apps sign out |
| 2 | Plan | Presses Rotate now | The new password, shown once |
| 3 | Plan | Copies it and presses Done | Signed-out apps ask for the new password |

### Ask for a new kind of media

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | My services | Asks for Comics | Request sent to admins |
| 2 | Home (admin) | Opens "Add Comics" | Plan: deploy Komga and Mylar3, storage, backups |
| 3 | Plan | Picks the system and the share | Defaults filled in |
| 4 | Plan | Applies | Each change runs and reports |
| 5 | Home | Sees "Comics are here" | Comics appears in Browse |

## Admin

### Land on Home and act

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Home | Lands on the same Home as everyone | Needs you shows approvals, for admins only |
| 2 | Home | Approves two requests | No page change |
| 3 | Home | Presses Open dashboard | Dashboard |
| 4 | Dashboard | Reads what needs attention | Systems not answering, old backups |

### Triage a system that is not answering

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Dashboard | Presses Triage on "2 systems not answering" | node-8's page |
| 2 | node-8 | Reads what orca knows | Proxmox sees it online; the daemon refused |
| 3 | node-8 | Presses Restart orca through Proxmox | Plan, then the restart |
| 4 | Dashboard | Sees 9 of 10 answering | The inbox item clears |

### Find anything in the fleet

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Topology | Reads the collapsed tree | Every system with health and disk |
| 2 | Topology | Taps node-2 | It expands in place to its stacks |
| 3 | Topology | Taps a stack, then › on a container | The service page |
| 4 | Search | Types node-2 | Systems, services and media in one list |

### Mount a share on a service

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Service page · Storage | Presses Mount a share | The mount flow |
| 2 | Mount | Picks share-1 (SMB) and read-only | A plan listing every change |
| 3 | Plan | Applies | The mount shows healthy on Storage |

### Add a backup target

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Storage · Backups | Presses Add target | Target form |
| 2 | Target form | Picks S3 and a bucket | Credentials from the secrets store |
| 3 | Target form | Sets a schedule and retention | Guests inherit unless overridden |
| 4 | Target form | Presses Test | A small backup is written and checksum-verified |
| 5 | Target form | Saves | Listed with its next run |

### Add a name for a service

| Step | Screen | Does | Result |
| --- | --- | --- | --- |
| 1 | Service page · Routes | Sees "No name yet" | Add a name |
| 2 | Plan | Reads the AdGuard rewrite and Caddy site | Route order puts the name first |
| 3 | Plan | Applies | Users see the name as the default path |
