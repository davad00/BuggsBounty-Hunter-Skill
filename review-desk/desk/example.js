globalThis.DEMO={
  "format": "bb.workspace/2",
  "policy": {
    "project": "Northstar",
    "assets": [
      "Audit log",
      "Accounts",
      "Billing",
      "Exports"
    ],
    "environments": [
      "local",
      "staging",
      "production"
    ],
    "author": "Sample author",
    "recipient": "Northstar assurance team",
    "reviewer": {
      "format": "bb.public/2",
      "name": "Sample reviewer",
      "key": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEdnl0/YcdrWh4UUfhM7VmtH0OHmyN1On/SESnTVh3s//tiDp5zxNQCoRKu1huo3B5XZXSbVEA+vzFJ5c5uGyUDA=="
    }
  },
  "items": [
    {
      "record": {
        "id": "BB-0024",
        "revision": 1,
        "title": "Audit log omits role changes",
        "asset": "Audit log",
        "root": "Missing role history",
        "severity": "Medium",
        "environment": "staging",
        "limits": "The observation covers one staging export. The production log and older exports remain unverified.",
        "claims": [
          {
            "text": "The audit export has no role change entry for the recorded update.",
            "exhibit": "E1",
            "quote": "Role updates recorded = 1. Matching audit entries = 0."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Staging reconciliation, row 18",
            "environment": "staging",
            "text": "Record 24   /   Quality review\nRole updates recorded = 1. Matching audit entries = 0.\nEnd of observation."
          }
        ]
      },
      "decision": null,
      "notes": []
    },
    {
      "record": {
        "id": "BB-0023",
        "revision": 1,
        "title": "Account closure still shows as pending",
        "asset": "Accounts",
        "root": "Delayed closure state",
        "severity": "Low",
        "environment": "production",
        "limits": "The underlying account state was not independently checked.",
        "claims": [
          {
            "text": "The closure receipt still displays a pending state.",
            "exhibit": "E1",
            "quote": "Closure receipt status remains pending after confirmation."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Local status receipt",
            "environment": "local",
            "text": "Record 23   /   Quality review\nClosure receipt status remains pending after confirmation.\nEnd of observation."
          }
        ]
      },
      "decision": null,
      "notes": []
    },
    {
      "record": {
        "id": "BB-0022",
        "revision": 1,
        "title": "Billing export repeats the last row",
        "asset": "Billing",
        "root": "Duplicate last row",
        "severity": "Low",
        "environment": "local",
        "limits": "Only a single sample file was reviewed.",
        "claims": [
          {
            "text": "Every billing export repeats its final row.",
            "exhibit": "E1",
            "quote": "Sample invoice export contains two copies of the final row."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Example statement, row 34",
            "environment": "local",
            "text": "Record 22   /   Quality review\nSample invoice export contains two copies of the final row.\nEnd of observation."
          }
        ]
      },
      "decision": {
        "format": "bb.decision/2",
        "digest": "a17ddb0b04ce831d59bc26b265b9f16e64caa3a4e9daea5a29792e9f4d47441d",
        "at": "2026-12-12T17:33:35.247Z",
        "votes": [
          {
            "outcome": "return",
            "reason": "One example supports a single duplicate. It cannot establish what every export contains."
          }
        ],
        "signature": "n1ofUG1LLptPHsSHceY/HpPkHEyLs2uPcjG0HpOzCbvY1N7LQieh15HpGKrmnQQkVmUIoKO7LO9JBZ0/C2ruRA=="
      },
      "notes": []
    },
    {
      "record": {
        "id": "BB-0021",
        "revision": 1,
        "title": "Redaction missing from export preview",
        "asset": "Exports",
        "root": "Unmasked labels",
        "severity": "Medium",
        "environment": "local",
        "limits": "The downloadable copy and other environments remain unverified.",
        "claims": [
          {
            "text": "The local preview shows an unmasked sample label.",
            "exhibit": "E1",
            "quote": "Sample label displayed in full in the export preview."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Preview review log, entry 4",
            "environment": "local",
            "text": "Record 21   /   Quality review\nSample label displayed in full in the export preview.\nEnd of observation."
          }
        ]
      },
      "decision": {
        "format": "bb.decision/2",
        "digest": "cae8e846d9c52850da02c1bd52765938877885abae5f172c3c271d1732ee77ee",
        "at": "2026-12-12T17:33:35.399Z",
        "votes": [
          {
            "outcome": "support",
            "reason": "The cited preview record shows the sample label in full and the claim is limited to the preview."
          }
        ],
        "signature": "2GMAFnw9dZfsjxWLOBpGCh0A8AYukkSvlvMwP6vLQQ1TgPDyewSAMWjGuCUu0UiQ8/qepeoumOVgDopoGZJCcg=="
      },
      "notes": [
        {
          "at": "2026-12-12T17:33:35.707Z",
          "text": "Copy retained for the next internal review."
        }
      ]
    },
    {
      "record": {
        "id": "BB-0020",
        "revision": 1,
        "title": "Receipt date uses the previous day",
        "asset": "Billing",
        "root": "Receipt date offset",
        "severity": "Low",
        "environment": "staging",
        "limits": "The timezone of the original record could not be established.",
        "claims": [
          {
            "text": "The receipt shows a different date from the ledger.",
            "exhibit": "E1",
            "quote": "Recorded date differs by one day from the ledger date."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Staging review log, entry 5",
            "environment": "staging",
            "text": "Record 20   /   Quality review\nRecorded date differs by one day from the ledger date.\nEnd of observation."
          }
        ]
      },
      "decision": {
        "format": "bb.decision/2",
        "digest": "75869e9467d3366a6f4057c7b2ba5458cc8138ec9dfce96816904e03ea61fb5e",
        "at": "2026-12-12T17:33:35.554Z",
        "votes": [
          {
            "outcome": "return",
            "reason": "Identify the specific ledger comparison before stating the receipt date differs."
          }
        ],
        "signature": "bLBc1dEZIpBcKXGVicZJZAZqVM1TWNmyfxPlpvQw8NcWG+yj5tF8RUeaIoovb3GZ+KG7scv8Mj3ves5lh7FNkg=="
      },
      "notes": []
    },
    {
      "record": {
        "id": "BB-0019",
        "revision": 1,
        "title": "File history has an empty actor field",
        "asset": "Audit log",
        "root": "Empty actor field",
        "severity": "Unrated",
        "environment": "local",
        "limits": "The original record was not included.",
        "claims": [
          {
            "text": "The history record omits the actor.",
            "exhibit": "E1",
            "quote": "No actor is listed for the sample document."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Document history",
            "environment": "local",
            "text": ""
          }
        ]
      },
      "decision": null,
      "notes": []
    },
    {
      "record": {
        "id": "BB-0020",
        "revision": 2,
        "title": "Receipt date uses the previous day",
        "asset": "Billing",
        "root": "Receipt date offset",
        "severity": "Low",
        "environment": "staging",
        "limits": "The timezone of the original record could not be established.",
        "claims": [
          {
            "text": "The receipt shows a different date from the ledger.",
            "exhibit": "E1",
            "quote": "Recorded date differs by one day from the ledger date."
          }
        ],
        "exhibits": [
          {
            "id": "E1",
            "source": "Receipt comparison with ledger entry 42",
            "environment": "staging",
            "text": "Record 20   /   Quality review\nRecorded date differs by one day from the ledger date.\nEnd of observation."
          }
        ]
      },
      "decision": null,
      "notes": []
    }
  ]
};
