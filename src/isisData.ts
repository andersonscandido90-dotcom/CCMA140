import { IsisEntry } from './types';
import { getVaultData } from './utils/cryptoVault';

/**
 * Retorna os 671 canais de alarmes do ISIS a partir do cofre criptografado em memória.
 * NENHUM canal de alarme permanece em texto claro no código compilado.
 */
export const getIsisData = (): IsisEntry[] => {
  return getVaultData()?.isisData || [];
};

export const ISIS_DATA: IsisEntry[] = new Proxy([] as IsisEntry[], {
  get(target, prop, receiver) {
    const list = getVaultData()?.isisData || [];
    if (prop === 'length') return list.length;
    if (prop === 'filter') return list.filter.bind(list);
    if (prop === 'find') return list.find.bind(list);
    if (prop === 'map') return list.map.bind(list);
    if (prop === 'forEach') return list.forEach.bind(list);
    if (prop === 'slice') return list.slice.bind(list);
    if (typeof prop === 'string' && !isNaN(Number(prop))) {
      return list[Number(prop)];
    }
    return Reflect.get(list, prop, receiver);
  }
});

export const SAMPLE_ISIS_CSV_TEMPLATE = `Canal;Description (EN);Tradução (PT);Categoria
0101;MAIN ENGINE LUB OIL LOW PRESSURE;PRESSÃO BAIXA DE ÓLEO LUBRIFICANTE DO MOTOR PRINCIPAL;PROPULSÃO
0102;GENERATOR 1 HIGH COOLING WATER TEMP;TEMPERATURA ALTA DA ÁGUA DE RESFRIAMENTO DO GERADOR 1;GERAÇÃO
0205;BILGE WELL HIGH LEVEL ALARM;ALARME DE NÍVEL ALTO NO POÇO DE PORÃO;CAV
`;

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cols.push(current.trim());
  return cols.map((c) => c.replace(/^["']|["']$/g, '').trim());
}

/**
 * Converte conteúdo CSV/TSV (arquivo ou texto colado) em lista de canais ISIS.
 * Formato esperado: Canal ; Description (EN) ; Tradução (PT) ; Categoria (opcional)
 */
export function parseCSVToIsisEntries(text: string): IsisEntry[] {
  if (!text || !text.trim()) return [];

  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  let delimiter = ';';
  if (lines[0].includes('\t')) {
    delimiter = '\t';
  } else if ((lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length) {
    delimiter = ';';
  } else if (lines[0].includes(',')) {
    delimiter = ',';
  }

  let startIndex = 0;
  const firstCols = splitDelimitedLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const firstJoined = firstCols.join(' ');
  if (
    firstJoined.includes('canal') ||
    firstJoined.includes('channel') ||
    firstJoined.includes('description') ||
    firstJoined.includes('descrição') ||
    firstJoined.includes('descricao') ||
    firstJoined.includes('tradução') ||
    firstJoined.includes('traducao')
  ) {
    startIndex = 1;
  }

  const byChannel = new Map<string, IsisEntry>();

  for (let i = startIndex; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;

    const cols = splitDelimitedLine(rawLine, delimiter);
    const channel = (cols[0] || '').trim().toUpperCase();
    if (!channel) continue;

    const description = (cols[1] || '').trim().toUpperCase();
    const translation = (cols[2] || '').trim().toUpperCase();
    const category = (cols[3] || '').trim().toUpperCase();

    if (!description && !translation) continue;

    byChannel.set(channel, {
      channel,
      description: description || translation,
      translation: translation || description,
      ...(category ? { category } : {})
    });
  }

  return Array.from(byChannel.values());
}

/**
 * Exporta a lista atual de canais ISIS para formato CSV compatível com Excel.
 */
export function exportIsisEntriesToCSV(entries: IsisEntry[]): string {
  const escapeCell = (val?: string) => `"${(val || '').replace(/"/g, '""')}"`;
  const header = 'Canal;Description (EN);Tradução (PT);Categoria\n';
  const rows = entries
    .map((e) =>
      [
        escapeCell(e.channel),
        escapeCell(e.description),
        escapeCell(e.translation),
        escapeCell(e.category)
      ].join(';')
    )
    .join('\n');

  return '\uFEFF' + header + rows;
}
