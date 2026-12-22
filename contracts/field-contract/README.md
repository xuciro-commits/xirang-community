# Field contracts

Install these versioned interfaces before the calling application and the field provider. The package declares no stations or device connections.

- `measure.mass/1` requests one measurement per work reference, accepts a scanned mass with its source assignment and sample interval, and exposes results by work, station and scan. A caller may withdraw the same request after independent review. Preserve the request key when withdrawing.
- `label.print/1` requests a label for a station and code. The request acknowledges intent only. Printing and physical handover require separate evidence.
- `field.alert/1` reports a device outage or a measurement issue and confirms recovery of a particular outage. Its reviews expose the work reference, reweighed mass and status. An open measurement review blocks acceptance.
- `field.execute/1` requests work by station and capability. A paired endpoint may take it once, return a correlated result and scan a physical receipt. Unknown outcomes require an on-site decision.
- `station.pass/1` arms a shopfloor station pass-through gate for a work order and unit serial, records process interlock verification (`waiting -> interlocked / passed`), and exposes pass-through status to production completion guards.
- `material.move/1` requests automated zone-to-zone carrier transport for an AGV/RCS fleet provider and exposes verified delivery receipts to warehouse putaway guards.

