/** Utilidades para mostrar entidades con nombre + ID Ciervo en lugar de solo IDs internos. */

export interface EntityDisplay {
  title: string;
  subtitle: string;
}

function firstString(...values: unknown[]): string {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim();
    }
  }
  return '';
}

function mergeNested(record: Record<string, unknown>, nestedKeys: string[]): Record<string, unknown> {
  let merged = { ...record };
  for (const key of nestedKeys) {
    const nested = record[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      merged = { ...merged, ...(nested as Record<string, unknown>) };
    }
  }
  return merged;
}

function joinName(record: Record<string, unknown>): string {
  return firstString(
    record['fullName'],
    record['displayName'],
    record['userName'],
    record['actorName'],
    record['actorUserName'],
    record['sourceUserName'],
    record['targetUserName'],
    record['clientName'],
    record['peerDisplayName'],
    record['peerName'],
    record['requesterName'],
    record['childName'],
    record['guardianName'],
    [record['name'], record['lastName'] ?? record['lastname']].filter(Boolean).join(' ').trim() || undefined,
    record['title'],
    record['businessName'],
  );
}

function ciervoId(record: Record<string, unknown>): string {
  return firstString(
    record['ciervoId'],
    record['ciervoCode'],
    record['userCiervoId'],
    record['businessCiervoId'],
    record['childCiervoId'],
    record['guardianCiervoId'],
    record['ownerCiervoId'],
  );
}

function internalId(record: Record<string, unknown>, keys: string[]): string {
  return firstString(...keys.map(key => record[key]));
}

const USER_NESTED_KEYS = ['user', 'requester', 'payer', 'guardian', 'createdBy', 'participant', 'tutor', 'child'];
const BUSINESS_NESTED_KEYS = ['business', 'selectedBusiness', 'merchant', 'club'];

export function formatUserEntity(record: Record<string, unknown> | null | undefined, idKeys: string[]): EntityDisplay {
  if (!record) return { title: '-', subtitle: '' };
  const merged = mergeNested(record, USER_NESTED_KEYS);
  const name = joinName(merged);
  const ciervo = ciervoId(merged);
  const id = internalId(merged, idKeys.length ? idKeys : ['userId']);
  if (name && ciervo) return { title: name, subtitle: `ID Ciervo ${ciervo}` };
  if (name) return { title: name, subtitle: id ? `ID interno ${id}` : '' };
  if (ciervo) return { title: `ID Ciervo ${ciervo}`, subtitle: id ? `ID interno ${id}` : '' };
  return { title: id ? `ID ${id}` : '-', subtitle: '' };
}

export function formatBusinessEntity(
  record: Record<string, unknown> | null | undefined,
  idKeys: string[] = ['businessId', 'selectedBusinessId', 'clubId', 'id'],
): EntityDisplay {
  if (!record) return { title: '-', subtitle: '' };
  const merged = mergeNested(record, BUSINESS_NESTED_KEYS);
  const name = firstString(merged['businessName'], merged['name'], merged['clubName'], merged['merchantName']);
  const ciervo = ciervoId(merged);
  const owner = firstString(merged['ownerName'], merged['ownerFullName']);
  const id = internalId(merged, idKeys);
  const title = name || (ciervo ? `ID Ciervo ${ciervo}` : id ? `Negocio #${id}` : '-');
  const subtitleParts = [
    ciervo && name ? `ID Ciervo ${ciervo}` : '',
    owner ? `Propietario: ${owner}` : '',
    id && !name ? `ID interno ${id}` : '',
  ].filter(Boolean);
  return { title, subtitle: subtitleParts.join(' · ') };
}

export function formatChildEntity(record: Record<string, unknown> | null | undefined): EntityDisplay {
  const merged = record
    ? mergeNested(
        {
          ...record,
          fullName: record['childFullName'] ?? record['childName'],
          ciervoId: record['childCiervoId'] ?? record['childCiervoCode'],
          name: record['childName'],
        },
        ['child'],
      )
    : record;
  return formatUserEntity(merged, ['childProfileId', 'childUserId', 'minorUserId', 'kidId']);
}

export function formatGuardianEntity(record: Record<string, unknown> | null | undefined): EntityDisplay {
  const merged = record
    ? mergeNested(
        {
          ...record,
          fullName: record['guardianFullName'] ?? record['guardianName'] ?? record['tutorFullName'],
          ciervoId: record['guardianCiervoId'] ?? record['tutorCiervoId'],
        },
        ['guardian', 'tutor'],
      )
    : record;
  return formatUserEntity(merged, ['guardianUserId', 'tutorUserId', 'parentUserId']);
}

export function formatParticipantEntity(record: Record<string, unknown> | null | undefined): EntityDisplay {
  const merged = record
    ? mergeNested(
        {
          ...record,
          fullName: record['participantName'] ?? record['participantFullName'],
          ciervoId: record['participantCiervoId'],
        },
        ['participant'],
      )
    : record;
  return formatUserEntity(merged, ['participantId', 'participantUserId', 'userId']);
}

export function receiptViewUrl(record: Record<string, unknown> | null | undefined): string | null {
  if (!record) return null;
  const url = firstString(record['pdfUrl'], record['receiptUrl'], record['downloadUrl'], record['viewUrl']);
  return url || null;
}

export function receiptPdfPath(id: string | number): string {
  return `admin/receipts/${id}/pdf`;
}
