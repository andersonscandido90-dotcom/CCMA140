import React, { useState, useMemo } from 'react';
import {
  Search,
  Monitor,
  Terminal,
  Tag,
  Edit3,
  CheckCircle2,
  Plus,
  Trash2,
  X,
  Check,
  List,
  Upload,
  Download,
  FileSpreadsheet,
  Info
} from 'lucide-react';
import { ISIS_DATA } from '../constants';
import {
  SAMPLE_ISIS_CSV_TEMPLATE,
  parseCSVToIsisEntries,
  exportIsisEntriesToCSV
} from '../isisData';
import { IsisEntry } from '../types';

type IsisImportMode = 'upsert' | 'update_only' | 'replace';

interface Props {
  overrides: Record<string, string>;
  customEntries?: IsisEntry[];
  editedEntries?: Record<string, IsisEntry>;
  removedChannels?: string[];
  onOverrideChange: (channel: string, translation: string) => void;
  onAddEntry?: (entry: IsisEntry) => void;
  onEditEntry?: (originalChannel: string, isBase: boolean, updated: IsisEntry) => void;
  onDeleteEntry?: (originalChannel: string, isBase: boolean) => void;
  onImportEntries?: (
    entries: IsisEntry[],
    mode: IsisImportMode
  ) => { updated: number; added: number; total: number };
}

interface ResolvedIsisItem extends IsisEntry {
  _sourceKey: string;
  _isBase: boolean;
  _isModified: boolean;
}

const IsisPanel: React.FC<Props> = ({
  overrides,
  customEntries = [],
  editedEntries = {},
  removedChannels = [],
  onOverrideChange,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onImportEntries
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showAllMode, setShowAllMode] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(30);

  // Add / Edit modal state
  const [showModal, setShowModal] = useState(false);
  const [editingTarget, setEditingTarget] = useState<ResolvedIsisItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState<IsisEntry>({
    channel: '',
    description: '',
    translation: '',
    category: ''
  });

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<ResolvedIsisItem | null>(null);

  // CSV Import modal state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMode, setImportMode] = useState<IsisImportMode>('upsert');
  const [importPreview, setImportPreview] = useState<IsisEntry[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReplaceImport, setConfirmReplaceImport] = useState(false);

  // Toast feedback state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Merge base vault entries with custom, edited, overridden, and removed channels
  const allEntries = useMemo<ResolvedIsisItem[]>(() => {
    const removedSet = new Set(removedChannels);

    const customResolved: ResolvedIsisItem[] = customEntries.map((item) => ({
      ...item,
      translation: overrides[item.channel] !== undefined ? overrides[item.channel] : item.translation,
      _sourceKey: item.channel,
      _isBase: false,
      _isModified: true
    }));

    const baseResolved: ResolvedIsisItem[] = ISIS_DATA
      .filter((item) => !removedSet.has(item.channel))
      .map((item) => {
        const edited = editedEntries[item.channel];
        const baseItem = edited || item;
        const currentChannel = baseItem.channel;
        const hasOverride = overrides[currentChannel] !== undefined;
        return {
          ...baseItem,
          translation: hasOverride ? overrides[currentChannel] : baseItem.translation,
          _sourceKey: item.channel,
          _isBase: true,
          _isModified: Boolean(edited || hasOverride)
        };
      });

    return [...customResolved, ...baseResolved];
  }, [customEntries, editedEntries, removedChannels, overrides]);

  const filteredData = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) {
      return showAllMode ? allEntries : [];
    }
    return allEntries.filter((item) => {
      const ch = item.channel.toLowerCase();
      const desc = item.description.toLowerCase();
      const tr = item.translation.toLowerCase();
      const cat = (item.category || '').toLowerCase();
      return ch.includes(query) || desc.includes(query) || tr.includes(query) || cat.includes(query);
    });
  }, [allEntries, searchTerm, showAllMode]);

  const displayedData = useMemo(() => {
    if (!searchTerm.trim() && showAllMode) {
      return filteredData.slice(0, visibleLimit);
    }
    return filteredData;
  }, [filteredData, searchTerm, showAllMode, visibleLimit]);

  const handleOpenAdd = () => {
    setEditingTarget(null);
    setFormError(null);
    setFormData({
      channel: '',
      description: '',
      translation: '',
      category: ''
    });
    setShowModal(true);
  };

  const handleOpenEdit = (item: ResolvedIsisItem) => {
    setEditingTarget(item);
    setFormError(null);
    setFormData({
      channel: item.channel,
      description: item.description,
      translation: item.translation,
      category: item.category || ''
    });
    setShowModal(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const channel = formData.channel.trim().toUpperCase();
    const description = formData.description.trim().toUpperCase();
    const translation = formData.translation.trim().toUpperCase();
    const category = (formData.category || '').trim().toUpperCase();

    if (!channel || !description || !translation) {
      setFormError('Preencha o Canal, a Descrição (EN) e a Tradução (PT).');
      return;
    }

    const duplicate = allEntries.find(
      (entry) =>
        entry.channel.trim().toUpperCase() === channel &&
        (!editingTarget || entry._sourceKey !== editingTarget._sourceKey || entry._isBase !== editingTarget._isBase)
    );
    if (duplicate) {
      setFormError(`O canal "${channel}" já existe na lista ISIS.`);
      return;
    }

    const payload: IsisEntry = {
      channel,
      description,
      translation,
      ...(category ? { category } : {})
    };

    if (editingTarget) {
      if (onEditEntry) {
        onEditEntry(editingTarget._sourceKey, editingTarget._isBase, payload);
      } else {
        onOverrideChange(channel, translation);
      }
      showToast(`Canal ${channel} atualizado com sucesso.`);
    } else {
      if (onAddEntry) {
        onAddEntry(payload);
      }
      setSearchTerm(channel);
      showToast(`Novo canal ${channel} adicionado com sucesso.`);
    }

    setFormError(null);
    setShowModal(false);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (onDeleteEntry) {
      onDeleteEntry(deleteTarget._sourceKey, deleteTarget._isBase);
    }
    showToast(`Canal ${deleteTarget.channel} excluído.`);
    setDeleteTarget(null);
  };

  // CSV Import / Export handlers
  const handleImportTextChange = (text: string) => {
    setImportText(text);
    setImportError(null);
    setConfirmReplaceImport(false);
    setImportPreview(parseCSVToIsisEntries(text));
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        handleImportTextChange(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_ISIS_CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo_canais_isis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const csvContent = exportIsisEntriesToCSV(allEntries);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `canais_isis_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`CSV exportado com ${allEntries.length} canais ISIS.`);
  };

  const handleConfirmImport = () => {
    if (importPreview.length === 0) {
      setImportError('Nenhum canal válido encontrado no arquivo ou texto colado.');
      return;
    }

    if (importMode === 'replace' && !confirmReplaceImport) {
      setConfirmReplaceImport(true);
      return;
    }

    if (onImportEntries) {
      const summary = onImportEntries(importPreview, importMode);
      if (importMode === 'replace') {
        showToast(`Lista ISIS substituída com ${summary.total} canais.`);
      } else if (importMode === 'update_only') {
        showToast(`${summary.updated} canais existentes atualizados via CSV.`);
      } else {
        showToast(`CSV processado: ${summary.updated} atualizados e ${summary.added} novos adicionados.`);
      }
    }

    setShowImportModal(false);
    setImportText('');
    setImportPreview([]);
    setImportError(null);
    setConfirmReplaceImport(false);
  };

  return (
    <div className="bg-slate-900/80 border border-slate-800 shadow-2xl rounded-[1.5rem] lg:rounded-[3rem] p-6 lg:p-12 backdrop-blur-md animate-in fade-in duration-500">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white font-black text-sm px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <Check size={20} className="text-emerald-200" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-6 mb-10">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="p-4 bg-cyan-600 rounded-2xl shadow-xl shadow-cyan-900/20 shrink-0">
              <Monitor className="w-9 h-9 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-black text-white uppercase text-2xl lg:text-4xl tracking-tighter">ISIS</h3>
                <span className="bg-cyan-600/20 text-cyan-400 border border-cyan-500/30 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
                  {allEntries.length} Canais
                </span>
              </div>
              <p className="text-slate-400 font-bold uppercase text-[10px] lg:text-xs tracking-widest mt-1">
                Tradução, Cadastro e Atualização em Lote de Alarmes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs uppercase tracking-wider px-4 py-3 rounded-2xl shadow-lg shadow-cyan-900/30 flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Plus size={16} />
              <span>Novo Alarme</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setConfirmReplaceImport(false);
                setShowImportModal(true);
              }}
              className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 font-black text-xs uppercase tracking-wider px-4 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all"
            >
              <Upload size={16} />
              <span>Importar CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-black text-xs uppercase tracking-wider px-4 py-3 rounded-2xl flex items-center justify-center gap-2 transition-all"
            >
              <Download size={16} />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder="BUSCAR POR CANAL, DESCRIÇÃO (EN), TRADUÇÃO (PT) OU CATEGORIA..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl py-3.5 pl-12 pr-10 font-black uppercase text-sm text-white focus:border-cyan-500 outline-none transition-all shadow-inner"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white p-1"
                title="Limpar busca"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowAllMode((prev) => !prev);
              setVisibleLimit(30);
            }}
            className={`font-black text-xs uppercase tracking-wider px-5 py-3.5 rounded-2xl border flex items-center justify-center gap-2 transition-all shrink-0 ${
              showAllMode
                ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/40'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Exibir ou ocultar todos os canais sem precisar digitar"
          >
            <List size={16} />
            <span>{showAllMode ? 'Ocultar Lista' : 'Ver Todos'}</span>
          </button>
        </div>
      </div>

      {/* Results / Empty State */}
      {displayedData.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-center bg-slate-950/50 rounded-[2rem] border-2 border-dashed border-slate-800 px-6">
          <Terminal size={48} className="text-slate-700 mb-4" />
          <span className="font-black text-slate-500 uppercase tracking-widest text-sm">
            {searchTerm ? 'Nenhum resultado encontrado' : 'Digite o canal ISIS para tradução ou clique em "Ver Todos"'}
          </span>
          {searchTerm && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-5 bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all"
            >
              <Plus size={15} />
              <span>Incluir Novo Alarme</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {displayedData.map((item, idx) => {
              const currentTranslation = item.translation;

              return (
                <div
                  key={`${item._isBase ? 'base' : 'custom'}-${item._sourceKey}-${idx}`}
                  className="bg-slate-950/60 border border-slate-800 rounded-2xl p-6 hover:border-cyan-500/40 transition-all group"
                >
                  <div className="flex justify-between items-start gap-2 mb-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-cyan-600/10 border border-cyan-500/30 px-4 py-1.5 rounded-lg font-mono font-black text-cyan-400 text-lg">
                        {item.channel}
                      </span>
                      {item.category && (
                        <span className="bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-md text-[10px] font-black text-slate-400 uppercase">
                          {item.category}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item._isModified ? (
                        <div className="flex items-center gap-1 text-cyan-400 bg-cyan-500/10 px-2 py-1 rounded-md mr-1">
                          <CheckCircle2 size={12} />
                          <span className="text-[9px] font-black uppercase">
                            {item._isBase ? 'Editado' : 'Novo'}
                          </span>
                        </div>
                      ) : (
                        <Tag size={14} className="text-slate-600 mr-1" />
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 text-slate-400 hover:text-cyan-400 hover:bg-slate-800 rounded-lg transition-colors"
                        title="Alterar canal/alarme"
                      >
                        <Edit3 size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
                        title="Excluir canal/alarme"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-[9px] font-black text-slate-600 uppercase tracking-widest block mb-1">
                        Description (En)
                      </label>
                      <p className="font-mono text-sm text-slate-400 font-bold uppercase">{item.description}</p>
                    </div>
                    <div className="bg-slate-900/50 border border-slate-800 p-4 rounded-xl focus-within:border-cyan-500/50 transition-all">
                      <label className="text-[9px] font-black text-cyan-600 uppercase tracking-widest flex items-center gap-2 mb-1">
                        <Edit3 size={10} /> Tradução (Pt)
                      </label>
                      <textarea
                        value={currentTranslation}
                        onChange={(e) => onOverrideChange(item.channel, e.target.value)}
                        className="w-full bg-transparent border-none text-xs lg:text-sm text-white font-black uppercase resize-none focus:outline-none min-h-[60px]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {!searchTerm.trim() && showAllMode && visibleLimit < filteredData.length && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 30)}
                className="bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-400 font-black text-xs uppercase tracking-wider px-6 py-3 rounded-2xl transition-all"
              >
                Carregar mais canais ({displayedData.length} de {filteredData.length})
              </button>
            </div>
          )}
        </>
      )}

      {/* MODAL: Add / Edit ISIS Entry */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="absolute top-6 right-6 text-slate-500 hover:text-white p-2 rounded-xl bg-slate-950 border border-slate-800"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-cyan-600/20 text-cyan-400 rounded-2xl border border-cyan-500/30">
                <Monitor size={24} />
              </div>
              <div>
                <h3 className="font-black text-xl text-white uppercase">
                  {editingTarget ? 'Alterar Canal ISIS' : 'Novo Alarme ISIS'}
                </h3>
                <p className="text-xs text-slate-400">
                  Informe o canal, a descrição em inglês e a tradução em português.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4 text-xs font-bold">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 uppercase tracking-wider mb-1.5">Canal ISIS *</label>
                  <input
                    type="text"
                    required
                    value={formData.channel}
                    onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                    placeholder="Ex: 0101, A120"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 font-mono font-black text-cyan-400 text-base uppercase focus:border-cyan-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 uppercase tracking-wider mb-1.5">Categoria (Opcional)</label>
                  <input
                    type="text"
                    value={formData.category || ''}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    placeholder="Ex: PROPULSÃO, CAV"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 font-bold text-slate-200 text-xs uppercase focus:border-cyan-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 uppercase tracking-wider mb-1.5">Description (EN) *</label>
                <input
                  type="text"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Ex: MAIN ENGINE LUB OIL LOW PRESSURE"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 font-mono font-bold text-white text-sm uppercase focus:border-cyan-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 uppercase tracking-wider mb-1.5">Tradução (PT) *</label>
                <textarea
                  required
                  value={formData.translation}
                  onChange={(e) => setFormData({ ...formData, translation: e.target.value })}
                  placeholder="Ex: PRESSÃO BAIXA DE ÓLEO LUBRIFICANTE DO MOTOR PRINCIPAL"
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-bold text-white uppercase focus:border-cyan-500 outline-none resize-none"
                />
              </div>

              {formError && (
                <div className="bg-red-500/10 border border-red-500/40 text-red-400 px-3 py-2 rounded-xl text-xs font-bold">
                  {formError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-black px-5 py-3 rounded-xl uppercase text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-500 text-white font-black px-6 py-3 rounded-xl uppercase text-xs shadow-lg"
                >
                  {editingTarget ? 'Salvar Alterações' : 'Adicionar Alarme'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-red-600/20 text-red-400 rounded-2xl border border-red-500/30">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="font-black text-lg text-white uppercase">Excluir Canal ISIS</h3>
                <p className="text-xs text-slate-400">Esta ação removerá o alarme da lista salva.</p>
              </div>
            </div>

            <p className="text-sm text-slate-300">
              Tem certeza que deseja excluir o canal <strong className="font-mono text-cyan-400">{deleteTarget.channel}</strong> ({deleteTarget.translation || deleteTarget.description})?
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-black px-4 py-2.5 rounded-xl uppercase text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="bg-red-600 hover:bg-red-500 text-white font-black px-5 py-2.5 rounded-xl uppercase text-xs shadow-lg"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Batch CSV / Excel Import */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8">
            <button
              type="button"
              onClick={() => {
                setShowImportModal(false);
                setConfirmReplaceImport(false);
                setImportError(null);
              }}
              className="absolute top-6 right-6 text-slate-500 hover:text-white p-2 rounded-xl bg-slate-950 border border-slate-800"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-600/20 text-emerald-400 rounded-2xl border border-emerald-500/30">
                <FileSpreadsheet size={28} />
              </div>
              <div>
                <h3 className="font-black text-2xl text-white uppercase">
                  Carregar CSV para Atualizar Canais ISIS
                </h3>
                <p className="text-xs text-slate-400">
                  Importe um arquivo CSV/TSV do Excel ou cole a tabela para atualizar ou incluir canais em lote.
                </p>
              </div>
            </div>

            {/* Format banner */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                  <Info size={14} /> Formato Esperado (colunas separadas por ; ou ,):
                </span>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 border border-cyan-500/40 px-3 py-1 rounded-xl font-black text-[11px] uppercase transition-all flex items-center gap-1.5"
                >
                  <Download size={13} />
                  <span>Baixar Modelo CSV</span>
                </button>
              </div>
              <p className="text-slate-400 font-mono text-[11px] leading-relaxed">
                Canal ; Description (EN) ; Tradução (PT) ; Categoria (opcional)
              </p>
            </div>

            {/* File upload */}
            <div>
              <label className="block text-xs font-black text-slate-300 uppercase mb-2">
                Opção 1: Selecionar Arquivo CSV / TXT / TSV
              </label>
              <div className="border-2 border-dashed border-slate-800 hover:border-emerald-500/50 rounded-2xl p-6 text-center bg-slate-950/50 transition-colors">
                <Upload size={24} className="text-slate-500 mx-auto mb-2" />
                <span className="text-xs font-bold text-slate-300 block mb-1">
                  Selecione seu arquivo CSV exportado do Excel ou Google Sheets
                </span>
                <span className="text-[11px] text-slate-500 block mb-3">
                  Dica: Você também pode clicar em "Exportar CSV", editar no Excel e reimportar aqui.
                </span>
                <input
                  type="file"
                  accept=".csv,.txt,.tsv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                  id="isis-csv-file-input"
                />
                <label
                  htmlFor="isis-csv-file-input"
                  className="inline-block bg-emerald-600 hover:bg-emerald-500 text-white font-black px-4 py-2 rounded-xl text-xs uppercase cursor-pointer transition-all shadow-md"
                >
                  Escolher Arquivo...
                </label>
              </div>
            </div>

            {/* Paste area */}
            <div>
              <label className="block text-xs font-black text-slate-300 uppercase mb-2">
                Opção 2: Cole o texto ou linhas copiadas do Excel
              </label>
              <textarea
                value={importText}
                onChange={(e) => handleImportTextChange(e.target.value)}
                placeholder={`0101;MAIN ENGINE LUB OIL LOW PRESSURE;PRESSÃO BAIXA DE ÓLEO LUBRIFICANTE DO MOTOR PRINCIPAL;PROPULSÃO\n0102;GENERATOR 1 HIGH COOLING WATER TEMP;TEMPERATURA ALTA DA ÁGUA DO GERADOR 1;GERAÇÃO`}
                rows={4}
                className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 font-mono text-xs text-white placeholder-slate-600 focus:border-emerald-500 outline-none resize-y"
              />
            </div>

            {/* Preview */}
            {importPreview.length > 0 && (
              <div className="space-y-3 bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
                <span className="font-black text-emerald-400 text-xs uppercase tracking-wider flex items-center gap-2">
                  <Check size={16} /> {importPreview.length} Canais Prontos para Processamento
                </span>

                <div className="overflow-x-auto max-h-40 custom-scrollbar rounded-xl border border-slate-800">
                  <table className="w-full text-left text-[11px] font-mono">
                    <thead className="bg-slate-900 text-slate-400 uppercase font-black sticky top-0">
                      <tr>
                        <th className="p-2">Canal</th>
                        <th className="p-2">Description (EN)</th>
                        <th className="p-2">Tradução (PT)</th>
                        <th className="p-2">Categoria</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {importPreview.slice(0, 5).map((p, idx) => (
                        <tr key={idx} className="text-slate-300">
                          <td className="p-2 font-black text-cyan-400">{p.channel}</td>
                          <td className="p-2">{p.description}</td>
                          <td className="p-2 font-bold text-white">{p.translation}</td>
                          <td className="p-2 text-slate-400">{p.category || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {importPreview.length > 5 && (
                    <div className="p-2 text-center text-[10px] text-slate-500 bg-slate-900 font-bold border-t border-slate-800">
                      ... e mais {importPreview.length - 5} canais.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Import Mode */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-300 uppercase">
                Como aplicar o CSV nos canais atuais:
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label
                  className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                    importMode === 'upsert'
                      ? 'bg-cyan-600/20 border-cyan-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="isisImportMode"
                    value="upsert"
                    checked={importMode === 'upsert'}
                    onChange={() => {
                      setImportMode('upsert');
                      setConfirmReplaceImport(false);
                    }}
                    className="accent-cyan-500 mt-1"
                  />
                  <div>
                    <span className="font-black text-xs uppercase block">Atualizar e Adicionar</span>
                    <span className="text-[10px] text-slate-400">
                      Atualiza canais com o mesmo código e adiciona os novos.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                    importMode === 'update_only'
                      ? 'bg-blue-600/20 border-blue-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="isisImportMode"
                    value="update_only"
                    checked={importMode === 'update_only'}
                    onChange={() => {
                      setImportMode('update_only');
                      setConfirmReplaceImport(false);
                    }}
                    className="accent-blue-500 mt-1"
                  />
                  <div>
                    <span className="font-black text-xs uppercase block">Só Atualizar Existentes</span>
                    <span className="text-[10px] text-slate-400">
                      Altera apenas canais que já existem na lista atual.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                    importMode === 'replace'
                      ? 'bg-red-600/20 border-red-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="isisImportMode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => {
                      setImportMode('replace');
                      setConfirmReplaceImport(false);
                    }}
                    className="accent-red-500 mt-1"
                  />
                  <div>
                    <span className="font-black text-xs uppercase block text-red-400">Substituir Tudo</span>
                    <span className="text-[10px] text-slate-400">
                      Apaga os {allEntries.length} canais atuais e mantém só o CSV.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {importError && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-400 px-3 py-2 rounded-xl text-xs font-bold">
                {importError}
              </div>
            )}

            {confirmReplaceImport && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-300 px-4 py-3 rounded-2xl text-xs font-bold">
                Atenção: todos os {allEntries.length} canais atuais serão substituídos pelos {importPreview.length} canais do CSV. Clique no botão abaixo para confirmar.
              </div>
            )}

            {/* Footer buttons */}
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowImportModal(false);
                  setConfirmReplaceImport(false);
                  setImportError(null);
                }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-black px-5 py-3 rounded-xl uppercase text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={importPreview.length === 0}
                className={`${
                  confirmReplaceImport
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                } disabled:opacity-40 text-white font-black px-6 py-3 rounded-xl uppercase text-xs shadow-lg transition-all`}
              >
                {confirmReplaceImport
                  ? `Confirmar Substituição (${importPreview.length})`
                  : `Confirmar Importação (${importPreview.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IsisPanel;
