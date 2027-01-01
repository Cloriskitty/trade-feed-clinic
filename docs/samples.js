const demoCases = [
  {
    "title": "Filled, still new",
    "detail": "An earlier export shows 95 shares. Compare the later fills with an order still marked new.",
    "source": "Synthetic \u00b7 Dec 8 and 9 scenarios combined. No original account logs.",
    "a": {
      "captured_at": "2026-12-09T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e1",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "95",
            "cum_qty": "95",
            "leaves_qty": "5"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2026-12-09T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e1",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "95",
            "cum_qty": "95",
            "leaves_qty": "5"
          },
          {
            "id": "e2",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "fill",
            "qty": "5",
            "cum_qty": "100",
            "leaves_qty": "0"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2026-12-09T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "100",
        "filled_qty": "0",
        "status": "new"
      }
    }
  },
  {
    "title": "Later fill appears",
    "detail": "A second export now accounts for all 100 shares. Can we infer when the last fill occurred?",
    "source": "Synthetic \u00b7 Dec 9 activity completeness question. Capture times are illustrative.",
    "a": {
      "captured_at": "2026-12-09T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e1",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "95",
            "cum_qty": "95",
            "leaves_qty": "5"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2026-12-09T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e1",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "95",
            "cum_qty": "95",
            "leaves_qty": "5"
          },
          {
            "id": "e2",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "fill",
            "qty": "5",
            "cum_qty": "100",
            "leaves_qty": "0"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2026-12-09T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "100",
        "filled_qty": "100",
        "status": "filled"
      }
    }
  },
  {
    "title": "Missing 50 shares",
    "detail": "One execution is hidden from the second export. The cumulative quantity still looks right.",
    "source": "Public issue #170 \u00b7 A preserves published quantities. B omits row 4. Order and capture metadata simulated.",
    "a": {
      "captured_at": "2021-01-27T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": false,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "100",
            "cum_qty": "869",
            "leaves_qty": "131"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "51",
            "cum_qty": "970",
            "leaves_qty": "30"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-3",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "fill",
            "qty": "30",
            "cum_qty": "1000",
            "leaves_qty": "0"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-4",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "919",
            "leaves_qty": "81"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-5",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "719",
            "cum_qty": "769",
            "leaves_qty": "231"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-6",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "50",
            "leaves_qty": "950"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2021-01-27T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": false,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "100",
            "cum_qty": "869",
            "leaves_qty": "131"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "51",
            "cum_qty": "970",
            "leaves_qty": "30"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-3",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "fill",
            "qty": "30",
            "cum_qty": "1000",
            "leaves_qty": "0"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-5",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "719",
            "cum_qty": "769",
            "leaves_qty": "231"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-6",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "50",
            "leaves_qty": "950"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2021-01-27T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "1000",
        "filled_qty": "1000",
        "status": "filled"
      }
    }
  },
  {
    "title": "Reordered fills",
    "detail": "Same six activities, different response order. A repeated row should count only once.",
    "source": "Public issue #170 \u00b7 A preserves published quantities. B reordered with one replay. Order and metadata simulated.",
    "a": {
      "captured_at": "2021-01-27T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "100",
            "cum_qty": "869",
            "leaves_qty": "131"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "51",
            "cum_qty": "970",
            "leaves_qty": "30"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-3",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "fill",
            "qty": "30",
            "cum_qty": "1000",
            "leaves_qty": "0"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-4",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "919",
            "leaves_qty": "81"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-5",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "719",
            "cum_qty": "769",
            "leaves_qty": "231"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-6",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "50",
            "leaves_qty": "950"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2021-01-27T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-6",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "50",
            "leaves_qty": "950"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-5",
            "transaction_time": "2021-01-27T19:49:30.175Z",
            "type": "partial_fill",
            "qty": "719",
            "cum_qty": "769",
            "leaves_qty": "231"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-4",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "50",
            "cum_qty": "919",
            "leaves_qty": "81"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-3",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "fill",
            "qty": "30",
            "cum_qty": "1000",
            "leaves_qty": "0"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "51",
            "cum_qty": "970",
            "leaves_qty": "30"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "100",
            "cum_qty": "869",
            "leaves_qty": "131"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2021-01-27T19:49:30.176Z",
            "type": "partial_fill",
            "qty": "100",
            "cum_qty": "869",
            "leaves_qty": "131"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2021-01-27T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "1000",
        "filled_qty": "1000",
        "status": "filled"
      }
    }
  },
  {
    "title": "Partial history",
    "detail": "A page starts 37 shares into the order. Looking twice at the same page cannot close that gap.",
    "source": "Public forum #13652 \u00b7 Both inputs repeat the published two-row example. Order and metadata simulated.",
    "a": {
      "captured_at": "2024-01-12T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": false,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2024-01-12T18:19:13.030355Z",
            "type": "partial_fill",
            "qty": "1.534308929",
            "cum_qty": "38.534308929",
            "leaves_qty": "4"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2024-01-12T18:19:13.027857Z",
            "type": "fill",
            "qty": "4",
            "cum_qty": "42.534308929",
            "leaves_qty": "0"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2024-01-12T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": false,
      "pages": [
        [
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-1",
            "transaction_time": "2024-01-12T18:19:13.030355Z",
            "type": "partial_fill",
            "qty": "1.534308929",
            "cum_qty": "38.534308929",
            "leaves_qty": "4"
          },
          {
            "activity_type": "FILL",
            "order_id": "example",
            "id": "row-2",
            "transaction_time": "2024-01-12T18:19:13.027857Z",
            "type": "fill",
            "qty": "4",
            "cum_qty": "42.534308929",
            "leaves_qty": "0"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2024-01-12T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "42.534308929",
        "filled_qty": "42.534308929",
        "status": "filled"
      }
    }
  },
  {
    "title": "Replacement pending",
    "detail": "The order is awaiting replacement. A request does not show how the order ended.",
    "source": "Synthetic \u00b7 Dec 15 replacement scenario. No original order payload.",
    "a": {
      "captured_at": "2026-12-15T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e3",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "4",
            "cum_qty": "4",
            "leaves_qty": "6"
          }
        ]
      ]
    },
    "b": {
      "captured_at": "2026-12-15T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e3",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "4",
            "cum_qty": "4",
            "leaves_qty": "6"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2026-12-15T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "10",
        "filled_qty": "4",
        "status": "pending_replace"
      }
    }
  },
  {
    "title": "Cancel requested",
    "detail": "A partial fill appears while cancellation is pending. The actual event sequence is unknown.",
    "source": "Synthetic \u00b7 Dec 16 cancellation question. No original event stream.",
    "a": {
      "captured_at": "2026-12-16T20:00:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        []
      ]
    },
    "b": {
      "captured_at": "2026-12-16T20:05:00Z",
      "environment": "paper",
      "account": "demo",
      "query": {
        "scope": "all"
      },
      "pages_complete": true,
      "pages": [
        [
          {
            "id": "e3",
            "order_id": "example",
            "activity_type": "FILL",
            "type": "partial_fill",
            "qty": "4",
            "cum_qty": "4",
            "leaves_qty": "6"
          }
        ]
      ]
    },
    "orders": {
      "captured_at": "2026-12-16T20:05:00Z",
      "account": "demo",
      "environment": "paper",
      "order": {
        "id": "example",
        "qty": "10",
        "filled_qty": "4",
        "status": "pending_cancel"
      }
    }
  }
];
