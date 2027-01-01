# API contract
All requests: `POST {"action":"...","payload":{...}}` to Apps Script `/exec`.

| Action | Payload | Response `data` |
|---|---|---|
| `dashboard` | `{}` | `{kpi,byStatus,byWorkDate,publication}` |
| `articles.list` | `{q,status,dateFrom,dateTo,publicationStatus,volume,issue,page,pageSize}` | `{rows,total,page,pageSize}` |
| `articles.get` | `{recordId}` | article row |
| `articles.create` | `{code,title,status,workDate,notes}` | created row |
| `articles.update` | `{recordId,status,workDate,notes}` | updated row |
| `articles.delete` | `{recordId}` | `{recordId,isDeleted:true}` |
| `report.preview` | `{dateFrom,dateTo,status,volume,issue,includeUnpublished}` | `{rows,recordCount,byStatus,filters}` |
| `report.generate` | same + `{format:"pdf"}` | `{reportId,fileName,fileUrl,driveFileId,recordCount}` |
| `history.reports` | `{limit}` | report history rows |
| `history.backups` | `{limit}` | backup history rows |
| `history.logs` | `{actor,action,id,limit}` | activity log rows |
| `backup.create` | `{}` | backup history entry |

Dates are `yyyy-MM-dd`. Filters are optional. `volume`/`issue` match exact string values. `includeUnpublished:false` limits to Published; true includes all publication states (including missing publication rows). Errors use `{ok:false,error:"..."}`.
