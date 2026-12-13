# Workspace format

The desk writes UTF-8 JSON. Use the following minimal, fictional workspace or start from a saved copy. A null reviewer allows drafts only. Pin the independently obtained public card in the desk before review. One scope covers every revision.

```json
{
  "format": "bb.workspace/2",
  "policy": {
    "project": "Example",
    "author": "Case author",
    "recipient": "Example quality team",
    "assets": ["Activity log"],
    "environments": ["local"],
    "reviewer": null
  },
  "items": [{
    "record": {
      "id": "BB-0001",
      "revision": 1,
      "title": "Local export omits one event",
      "asset": "Activity log",
      "environment": "local",
      "root": "Missing activity entry",
      "severity": "Unrated",
      "limits": "Only the supplied sample was checked.",
      "claims": [{
        "text": "One expected activity entry is absent in this export.",
        "exhibit": "E1",
        "quote": "Expected entries 8. Exported entries 7."
      }],
      "exhibits": [{
        "id": "E1",
        "source": "Reconciliation record 12",
        "environment": "local",
        "text": "Expected entries 8. Exported entries 7."
      }]
    },
    "decision": null,
    "notes": []
  }]
}
```

Environments are local, staging or production. Severity is the author's rating of Unrated, Low, Medium, High or Critical. Text exhibits contain at most 65,536 characters each. Every claim cites a substantial exact substring of one exhibit. Remove unrelated material and redact confidential details manually. The built-in privacy screen is a limited heuristic.

For a revision, append an item with the same ID and the next integer revision. Keep the old record and decision intact. Start the new revision with a null decision and empty notes. A note has an ISO UTC timestamp with milliseconds in `at` and a `text` value. Notes are private and unsigned. Decisions must come from the reviewer. Unknown fields are rejected.

On approved revisions a note may also contain a `state` field. The desk offers Delivery recorded, Acknowledged, Needs information, Accepted, Duplicate, Resolved and Closed. These are private records of events outside the desk. They do not initiate contact or verify receipt.
