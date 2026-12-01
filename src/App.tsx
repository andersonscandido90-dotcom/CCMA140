import React, { useState, useEffect, useMemo, useRef, memo } from 'react';
import { 
  Activity, 
  Droplets, 
  LayoutDashboard,
  Calendar,
  Compass,
  Users,
  Shield,
  UserCheck,
  Menu,
  X,
  Tv,
  Monitor,
  ShieldAlert,
  ClipboardList,
  Clock,
  Download,
  Upload,
  Printer,
  Database,
  Flame,
  Waves,
  PhoneCall,
  RotateCcw,
  Lock
} from 'lucide-react';
import { EquipmentStatus, DailyReport, FuelData, EquipmentData, StabilityData, PersonnelData, LogEntry, CorteSoldaEntry, ExtensionEntry, CustomEquipment, EquipmentCategory, CavExerciseEntry, IsisEntry } from './types';
import { CATEGORIES, SHIP_CONFIG, EQUIPMENT_LOCATIONS, getVaultCategories, getVaultLocations } from './constants';
import { getInitialPhoneDirectory } from './phoneDirectoryData';
import { getIsisData } from './isisData';
import EquipmentSection from './components/EquipmentSection';
import FuelPanel from './components/FuelPanel';
import StabilityPanel from './components/StabilityPanel';
import StatusCharts from './components/StatusCharts';
import ActivityLog from './components/ActivityLog';
import CAVPanel from './components/CAVPanel';
import CorteSoldaPanel from './components/CorteSoldaPanel';
import RestrictionsPanel from './components/RestrictionsPanel';
import IsisPanel from './components/IsisPanel';
import AguadaPanel, { DEFAULT_AGUADA } from './components/AguadaPanel';
import PrintReport from './components/PrintReport';
import PrintSupervisionReport from './components/PrintSupervisionReport';
import BackupManagerModal from './components/BackupManagerModal';
import PhoneDirectoryPanel from './components/PhoneDirectoryPanel';
import SecurityLockScreen from './components/SecurityLockScreen';
import { AguadaData } from './types';
import { 
  getPriorReport, 
  getPreviousRestrictionInfo, 
  resolveAutoRestrictions, 
  saveMasterRestriction 
} from './utils/restrictionHistory';
import { 
  isSessionAuthenticated, 
  setSessionAuthenticated, 
  getAutoLockMinutes 
} from './utils/security';
import { 
  clearVaultData, 
  isVaultUnlocked, 
  tryRestoreSessionVault 
} from './utils/cryptoVault';

const DEFAULT_FUEL: FuelData = { 
  water: 0, lubOil: 0, fuelOil: 0, jp5: 0,
  maxWater: 581.00, maxLubOil: 84.540, maxFuelOil: 1868.589, maxJp5: 450
};

const DEFAULT_STABILITY: StabilityData = {
  draftForward: 6.5, 
  draftAft: 6.5, 
  heel: 0, 
  gm: 2.3, 
  displacement: 21500
};

const DEFAULT_PERSONNEL: PersonnelData = {
  supervisorMO: '', supervisorEL: '', fielCav: '',
  encarregadoMaquinas: '', auxiliares: ['', '', ''], patrulha: ['', '', '']
};

const ShipLogo = memo(({ className = "w-24 h-auto", customUrl }: { className?: string, customUrl?: string | null }) => {
  const [imageError, setImageError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const logoSrc = customUrl || SHIP_CONFIG.badgeUrl;
  
  if (!logoSrc || imageError) {
    return (
      <div className={`relative flex items-center justify-center shrink-0 ${className}`}>
        <div className="p-2.5 bg-gradient-to-br from-blue-700 via-blue-900 to-slate-950 rounded-2xl shadow-xl border border-blue-500/30 flex items-center justify-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-blue-400">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="rgba(59,130,246,0.15)"/>
            <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="rgba(59,130,246,0.15)"/>
            <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="rgba(59,130,246,0.15)"/>
            <circle cx="12" cy="12" r="2" stroke="currentColor" strokeWidth="1.5" fill="white" fillOpacity="0.3"/>
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
      
      <img 
        src={logoSrc}
        alt="Emblema" 
        className={`w-full h-full object-contain drop-shadow-2xl transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'}`}
        onLoad={() => setIsLoading(false)}
        onError={() => setImageError(true)}
      />
    </div>
  );
});

const PersonnelView: React.FC<{ 
  data: PersonnelData; 
  onChange: (key: keyof PersonnelData, value: any) => void;
  serviceNotes: string;
  onServiceNotesChange: (notes: string) => void;
}> = ({ data, onChange, serviceNotes, onServiceNotesChange }) => {
  const shifts = ["08:00 às 12:00", "12:00 às 16:00", "16:00 às 20:00"];

  const renderField = (label: string, value: string, key: keyof PersonnelData, icon: React.ReactNode) => (
    <div className="bg-slate-900 border border-slate-800 p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] flex flex-col gap-4">
      <div className="flex items-center gap-3 text-blue-400">
        {icon}
        <span className="font-black text-[10px] sm:text-xs uppercase tracking-widest text-slate-500">{label}</span>
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(key, e.target.value)}
        placeholder="NOME DO MILITAR..."
        className="bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-4 font-black uppercase text-xs sm:text-sm text-white focus:border-blue-500 outline-none transition-all"
      />
    </div>
  );

  const renderShiftList = (label: string, list: string[], key: 'auxiliares' | 'patrulha', icon: React.ReactNode) => (
    <div className="bg-slate-900 border border-slate-800 p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem] flex flex-col gap-4 sm:gap-6">
      <div className="flex items-center gap-3 text-blue-400">
        {icon}
        <span className="font-black text-[10px] sm:text-xs uppercase tracking-widest text-slate-500">{label}</span>
      </div>
      <div className="space-y-4">
        {list.map((item, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 ml-1">
              <Clock size={10} className="text-slate-600" />
              <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest">{shifts[idx] || `Turno ${idx + 1}`}</span>
            </div>
            <input
              type="text"
              value={item}
              onChange={(e) => {
                const newList = [...list];
                newList[idx] = e.target.value;
                onChange(key, newList);
              }}
              placeholder="NOME DO MILITAR..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-4 font-black uppercase text-xs sm:text-sm text-white focus:border-blue-500 outline-none transition-all"
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Barra Superior de Informação */}
      <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 p-4 sm:p-5 rounded-[1.5rem] sm:rounded-[2rem]">
        <div className="p-2.5 bg-blue-600/20 border border-blue-500/30 rounded-xl text-blue-400 shrink-0">
          <Users size={20} />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-black text-white uppercase tracking-wider">
            Tabela de Serviço / Escala
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Escala zerada a cada nova data. O campo <span className="text-indigo-400 font-bold">Anotações do Serviço</span> é salvo e recarregado automaticamente.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-12">
        <div className="space-y-6 sm:space-y-8">
          <h3 className="font-black flex items-center gap-4 text-white uppercase text-lg sm:text-xl lg:text-2xl mb-4 sm:mb-6">
            <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-blue-400" />
            Supervisão
          </h3>
          {renderField("Supervisor MO", data.supervisorMO, "supervisorMO", <UserCheck size={18} />)}
          {renderField("Supervisor EL", data.supervisorEL, "supervisorEL", <UserCheck size={18} />)}
          {renderField("Fiel CAV", data.fielCav, "fielCav", <Shield size={18} />)}
          {renderField("Supervisor de Máquinas", data.encarregadoMaquinas, "encarregadoMaquinas", <Activity size={18} />)}
        </div>
        
        <div className="space-y-6 sm:space-y-8">
          <h3 className="font-black flex items-center gap-4 text-white uppercase text-lg sm:text-xl lg:text-2xl mb-4 sm:mb-6">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-blue-400" />
            Quarto de Serviço do Dep Máquina
          </h3>
          {renderShiftList("Auxiliares de Serviço", data.auxiliares, "auxiliares", <Users size={18} />)}
          {renderShiftList("Patrulhas de Serviço", data.patrulha, "patrulha", <Shield size={18} />)}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-[2rem] sm:rounded-[3rem] mt-8">
        <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600/20 rounded-xl">
              <ClipboardList className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="font-black uppercase text-white text-lg sm:text-xl">
                Anotações do Serviço
              </h3>
              <p className="text-xs text-slate-400">
                Informações salvas e recarregadas automaticamente entre datas
              </p>
            </div>
          </div>
        </div>
        
        <textarea
          value={serviceNotes}
          onChange={(e) => onServiceNotesChange(e.target.value)}
          placeholder="Digite aqui observações gerais, ocorrências, lembretes, procedimentos ou qualquer informação relevante para o serviço..."
          className="w-full bg-slate-950 border-2 border-slate-800 rounded-2xl p-6 font-mono text-white placeholder-slate-600 focus:border-indigo-500/50 focus:outline-none transition-all resize-y min-h-[200px] text-base"
        />
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mt-4">
          <span className="text-xs text-emerald-400/90 flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
            Salvo e recarregado automaticamente entre todas as datas
          </span>
          <span className="text-sm font-mono text-slate-600">
            {serviceNotes.length} caracteres
          </span>
        </div>
      </div>
    </div>
  );
};

// ========== INICIALIZAÇÃO SÍNCRONA ==========
const initializeAppData = () => {
  let savedDate = localStorage.getItem('selected_date') || new Date().toISOString().split('T')[0];
  console.log('📅 Data salva encontrada:', savedDate);

  let report: DailyReport | null = null;
  const savedReport = localStorage.getItem(`report_${savedDate}`);
  if (savedReport) {
    try {
      report = JSON.parse(savedReport) as DailyReport;
      console.log('✅ Relatório carregado para', savedDate, report);
    } catch (e) {
      console.error('❌ Erro ao parsear relatório:', e);
    }
  }

  if (!report) {
    const allKeys = Object.keys(localStorage).filter(k => k.startsWith('report_'));
    if (allKeys.length > 0) {
      const lastKey = allKeys.sort().reverse()[0];
      const fallbackDate = lastKey.replace('report_', '');
      const fallbackData = localStorage.getItem(lastKey);
      if (fallbackData) {
        try {
          report = JSON.parse(fallbackData) as DailyReport;
          savedDate = fallbackDate;
          localStorage.setItem('selected_date', savedDate);
          console.log('🔄 Usando último relatório disponível:', savedDate);
        } catch (e) {
          console.error('❌ Erro no fallback:', e);
        }
      }
    }
  }

  if (!report) {
    console.log('📭 Nenhum relatório salvo – iniciando vazio.');
    report = {
      date: savedDate,
      equipment: {},
      fuel: DEFAULT_FUEL,
      stability: DEFAULT_STABILITY,
      personnel: DEFAULT_PERSONNEL,
      aguada: DEFAULT_AGUADA,
      restrictionReasons: {},
      eductorStatuses: {},
      isisOverrides: {},
      corteSoldaList: [],
      cavExercises: [],
      logs: [],
      serviceNotes: localStorage.getItem('service_notes') || '',
      customEquipments: [],
      removedEquipments: []
    };
  } else {
    // Garante que serviceNotes exista, senão tenta recuperar do localStorage antigo
    if (!report.serviceNotes) {
      report.serviceNotes = localStorage.getItem('service_notes') || '';
    }
    if (!report.corteSoldaList) {
      report.corteSoldaList = [];
    }
    if (!report.cavExercises) {
      report.cavExercises = [];
    }
    if (!report.aguada) {
      report.aguada = DEFAULT_AGUADA;
    }
    if (!report.customEquipments) {
      try {
        const savedCustom = localStorage.getItem('custom_equipments');
        report.customEquipments = savedCustom ? JSON.parse(savedCustom) : [];
      } catch (e) {
        report.customEquipments = [];
      }
    }
    if (!report.removedEquipments) {
      try {
        const savedRemoved = localStorage.getItem('removed_equipments');
        report.removedEquipments = savedRemoved ? JSON.parse(savedRemoved) : [];
      } catch (e) {
        report.removedEquipments = [];
      }
    }

    // Auto-carrega restrições e indisponibilidades se o status for RESTRICTED ou UNAVAILABLE e o motivo estiver vazio
    if (report.equipment) {
      const auto = resolveAutoRestrictions(report.equipment, report.restrictionReasons || {}, savedDate);
      if (auto.autoFilledCount > 0) {
        report.restrictionReasons = auto.resolvedReasons;
        try {
          localStorage.setItem(`report_${savedDate}`, JSON.stringify(report));
        } catch (e) {
          console.error('Erro ao atualizar relatório inicial com restrições:', e);
        }
      }
    }
  }

  return { savedDate, report };
};

const App: React.FC = () => {
  const { savedDate, report: initialReport } = initializeAppData();

  const [selectedDate, setSelectedDate] = useState<string>(savedDate);
  const [equipmentData, setEquipmentData] = useState<EquipmentData>(initialReport.equipment);
  const [fuelData, setFuelData] = useState<FuelData>(initialReport.fuel);
  const [stabilityData, setStabilityData] = useState<StabilityData>(initialReport.stability);
  const [personnelData, setPersonnelData] = useState<PersonnelData>(initialReport.personnel);
  const [aguadaData, setAguadaData] = useState<AguadaData>(initialReport.aguada || DEFAULT_AGUADA);
  const [restrictionReasons, setRestrictionReasons] = useState<Record<string, string>>(initialReport.restrictionReasons);
  const [eductorStatuses, setEductorStatuses] = useState<Record<string, boolean>>(initialReport.eductorStatuses);
  const [isisOverrides, setIsisOverrides] = useState<Record<string, string>>(() => {
    if (initialReport.isisOverrides && Object.keys(initialReport.isisOverrides).length > 0) {
      return initialReport.isisOverrides;
    }
    try {
      const saved = localStorage.getItem('master_isis_overrides');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler master_isis_overrides', e);
    }
    return {};
  });
  const [customIsisEntries, setCustomIsisEntries] = useState<IsisEntry[]>(() => {
    try {
      const saved = localStorage.getItem('custom_isis_entries');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler custom_isis_entries', e);
    }
    return initialReport.customIsisEntries || [];
  });
  const [editedIsisEntries, setEditedIsisEntries] = useState<Record<string, IsisEntry>>(() => {
    try {
      const saved = localStorage.getItem('edited_isis_entries');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler edited_isis_entries', e);
    }
    return initialReport.editedIsisEntries || {};
  });
  const [removedIsisChannels, setRemovedIsisChannels] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('removed_isis_channels');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler removed_isis_channels', e);
    }
    return initialReport.removedIsisChannels || [];
  });
  const [corteSoldaList, setCorteSoldaList] = useState<CorteSoldaEntry[]>(initialReport.corteSoldaList || []);
  const [cavExercises, setCavExercises] = useState<CavExerciseEntry[]>(initialReport.cavExercises || []);
  const [logs, setLogs] = useState<LogEntry[]>(initialReport.logs);
  const [serviceNotes, setServiceNotes] = useState<string>(initialReport.serviceNotes || '');
  const [phoneDirectory, setPhoneDirectory] = useState<ExtensionEntry[]>(initialReport.phoneDirectory || []);
  const [customEquipments, setCustomEquipments] = useState<CustomEquipment[]>(() => {
    try {
      const saved = localStorage.getItem('custom_equipments');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler custom_equipments', e);
    }
    return initialReport.customEquipments || [];
  });
  const [removedEquipments, setRemovedEquipments] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('removed_equipments');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Erro ao ler removed_equipments', e);
    }
    return initialReport.removedEquipments || [];
  });
  const [view, setView] = useState<'menu-inicial' | 'equipment' | 'fuel' | 'stability' | 'personnel' | 'tv-mode' | 'eductors' | 'cav' | 'restrictions' | 'isis' | 'aguada' | 'phonebook'>('menu-inicial');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentTvSlide, setCurrentTvSlide] = useState(0);
  const [customLogo, setCustomLogo] = useState<string | null>(localStorage.getItem('custom_ship_logo'));
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showPrintView, setShowPrintView] = useState(false);
  const [showSupervisionPrintView, setShowSupervisionPrintView] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => isSessionAuthenticated() && isVaultUnlocked());
  const [vaultUnlockedAt, setVaultUnlockedAt] = useState<number>(() => isVaultUnlocked() ? Date.now() : 0);

  // Restauração de sessão criptografada (ex: refresh na mesma aba)
  useEffect(() => {
    if (!isAuthenticated) {
      tryRestoreSessionVault().then(unlocked => {
        if (unlocked) {
          setIsAuthenticated(true);
          setVaultUnlockedAt(Date.now());
        }
      });
    }
  }, [isAuthenticated]);

  // Carrega catálogo inicial de ramais ao abrir o cofre criptografado
  useEffect(() => {
    if (isAuthenticated && isVaultUnlocked()) {
      const PHONE_VAULT_VERSION = '2026-12-01-v2';
      const currentVersion = localStorage.getItem('ship_phone_vault_version');
      if (currentVersion !== PHONE_VAULT_VERSION) {
        const freshDirectory = getInitialPhoneDirectory();
        if (freshDirectory.length > 0) {
          setPhoneDirectory(freshDirectory);
          localStorage.setItem('ship_phone_directory', JSON.stringify(freshDirectory));
          localStorage.setItem('ship_phone_vault_version', PHONE_VAULT_VERSION);
        }
        return;
      }
      setPhoneDirectory(prev => {
        if (!prev || prev.length === 0) {
          return getInitialPhoneDirectory();
        }
        return prev;
      });
    }
  }, [isAuthenticated, vaultUnlockedAt]);

  // Bloqueio automático por inatividade para proteção dos dados sigilosos
  useEffect(() => {
    if (!isAuthenticated) return;

    let timer: any = null;

    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      const minutes = getAutoLockMinutes();
      if (minutes > 0) {
        timer = setTimeout(() => {
          setSessionAuthenticated(false);
          setIsAuthenticated(false);
        }, minutes * 60 * 1000);
      }
    };

    resetTimer();

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    const handleActivity = () => resetTimer();
    events.forEach(evt => window.addEventListener(evt, handleActivity, { passive: true }));

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach(evt => window.removeEventListener(evt, handleActivity));
    };
  }, [isAuthenticated]);

  const handleLockApp = () => {
    clearVaultData();
    setSessionAuthenticated(false);
    setIsAuthenticated(false);
    setSidebarOpen(false);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Categorias dinâmicas mesclando as estáticas decifradas com os novos equipamentos adicionados, excluindo os removidos
  const allCategories: EquipmentCategory[] = useMemo(() => {
    const catMap = new Map<string, string[]>();
    const removedSet = new Set(removedEquipments.map(r => r.toLowerCase()));
    const baseCats = getVaultCategories();

    baseCats.forEach(c => {
      const items = c.items.filter(item => !removedSet.has(item.toLowerCase()));
      catMap.set(c.name, items);
    });

    customEquipments.forEach(eq => {
      if (removedSet.has(eq.name.toLowerCase())) return;
      if (!catMap.has(eq.category)) {
        catMap.set(eq.category, []);
      }
      const list = catMap.get(eq.category)!;
      if (!list.includes(eq.name)) {
        list.push(eq.name);
      }
    });

    return Array.from(catMap.entries())
      .map(([name, items]) => ({ name, items }))
      .filter(c => c.items.length > 0);
  }, [customEquipments, removedEquipments, isAuthenticated, vaultUnlockedAt]);

  // Localizações dinâmicas mesclando as estáticas decifradas com os novos equipamentos
  const allLocations: Record<string, string> = useMemo(() => {
    const locs: Record<string, string> = { ...getVaultLocations() };
    customEquipments.forEach(eq => {
      if (eq.location) {
        locs[eq.name] = eq.location;
      }
    });
    return locs;
  }, [customEquipments, isAuthenticated, vaultUnlockedAt]);

  // Handler para adicionar novo equipamento
  const handleAddEquipment = (newEquip: CustomEquipment, initialStatus: EquipmentStatus) => {
    const filtered = customEquipments.filter(e => e.name.toLowerCase() !== newEquip.name.toLowerCase());
    const nextList = [...filtered, newEquip];
    setCustomEquipments(nextList);
    localStorage.setItem('custom_equipments', JSON.stringify(nextList));

    // Se estava na lista de removidos, remove para reaparecer
    const nextRemoved = removedEquipments.filter(r => r.toLowerCase() !== newEquip.name.toLowerCase());
    setRemovedEquipments(nextRemoved);
    localStorage.setItem('removed_equipments', JSON.stringify(nextRemoved));

    const nextEquipment = { ...equipmentData, [newEquip.name]: initialStatus };
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: newEquip.name,
      timestamp: new Date().toISOString(),
      oldStatus: EquipmentStatus.AVAILABLE,
      newStatus: initialStatus,
      user: 'CENTRO DE COMANDO'
    };

    saveData({
      equipment: nextEquipment,
      customEquipments: nextList,
      removedEquipments: nextRemoved,
      logs: [...logs, newLog]
    });
  };

  // Handler para remover equipamento (tanto personalizado quanto padrão)
  const handleDeleteEquipment = (nameToDelete: string) => {
    const isCustom = customEquipments.some(e => e.name.toLowerCase() === nameToDelete.toLowerCase());
    let nextCustom = customEquipments;
    if (isCustom) {
      nextCustom = customEquipments.filter(e => e.name.toLowerCase() !== nameToDelete.toLowerCase());
      setCustomEquipments(nextCustom);
      localStorage.setItem('custom_equipments', JSON.stringify(nextCustom));
    }

    const nextRemoved = Array.from(new Set([...removedEquipments, nameToDelete]));
    setRemovedEquipments(nextRemoved);
    localStorage.setItem('removed_equipments', JSON.stringify(nextRemoved));

    const nextEquipment = { ...equipmentData };
    delete nextEquipment[nameToDelete];

    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: nameToDelete,
      timestamp: new Date().toISOString(),
      oldStatus: equipmentData[nameToDelete] || EquipmentStatus.AVAILABLE,
      newStatus: EquipmentStatus.UNAVAILABLE,
      user: 'EQUIPAMENTO EXCLUÍDO'
    };

    saveData({
      equipment: nextEquipment,
      customEquipments: nextCustom,
      removedEquipments: nextRemoved,
      logs: [...logs, newLog]
    });
  };

  // Handler para restaurar equipamento excluído
  const handleRestoreEquipment = (nameToRestore: string) => {
    const nextRemoved = removedEquipments.filter(r => r.toLowerCase() !== nameToRestore.toLowerCase());
    setRemovedEquipments(nextRemoved);
    localStorage.setItem('removed_equipments', JSON.stringify(nextRemoved));

    saveData({
      removedEquipments: nextRemoved
    });
  };

  const NAV_ITEMS = useMemo(() => [
    { id: 'menu-inicial', icon: <LayoutDashboard size={18} />, label: 'Menu inicial' },
    { id: 'phonebook', icon: <PhoneCall size={18} />, label: 'Lista Telefônica' },
    { id: 'equipment', icon: <Activity size={18} />, label: 'Equipamentos' },
    { id: 'restrictions', icon: <ClipboardList size={18} />, label: 'Restrições' },
    { id: 'fuel', icon: <Droplets size={18} />, label: 'Cargas' },
    { id: 'aguada', icon: <Droplets size={18} />, label: 'Aguada' },
    { id: 'stability', icon: <Compass size={18} />, label: 'Estabilidade' },
    { id: 'eductors', icon: <Waves size={18} />, label: 'Edutores' },
    { id: 'cav', icon: <Flame size={18} />, label: 'CAV / Solda' },
    { id: 'isis', icon: <Monitor size={18} />, label: 'ISIS' },
    { id: 'personnel', icon: <Users size={18} />, label: 'Tabela de Serviço' }
  ], []);

  // Handler de anotações do serviço (precisa estar definido antes de qualquer uso)
  const handleServiceNotesChange = (notes: string) => {
    setServiceNotes(notes);
    localStorage.setItem('service_notes', notes); // compatibilidade
    // Salva também no relatório diário
    const currentReport = localStorage.getItem(`report_${selectedDate}`);
    if (currentReport) {
      const report = JSON.parse(currentReport) as DailyReport;
      report.serviceNotes = notes;
      localStorage.setItem(`report_${selectedDate}`, JSON.stringify(report));
    }
  };

  const saveCurrentReport = () => {
    const report: DailyReport = {
      date: selectedDate,
      equipment: equipmentData,
      fuel: fuelData,
      stability: stabilityData,
      personnel: personnelData,
      aguada: aguadaData,
      restrictionReasons,
      eductorStatuses,
      isisOverrides,
      customIsisEntries,
      editedIsisEntries,
      removedIsisChannels,
      corteSoldaList,
      cavExercises,
      phoneDirectory,
      logs,
      serviceNotes,
      customEquipments,
      removedEquipments
    };
    localStorage.setItem(`report_${selectedDate}`, JSON.stringify(report));
    if (serviceNotes && serviceNotes.trim().length > 0) {
      localStorage.setItem('service_notes', serviceNotes);
    }
    console.log('💾 Relatório salvo:', selectedDate);
  };

  const updateSelectedDate = (newDate: string) => {
    // 1. Salva o relatório da data atual antes de alternar de data
    saveCurrentReport();

    setSelectedDate(newDate);
    localStorage.setItem('selected_date', newDate);
    const saved = localStorage.getItem(`report_${newDate}`);
    if (saved) {
      try {
        const data = JSON.parse(saved) as DailyReport;

        // Auto-carrega restrições se o equipamento continua RESTRICTED ou UNAVAILABLE e está sem justificativa
        const existingReasons = data.restrictionReasons || {};
        const auto = resolveAutoRestrictions(data.equipment || {}, existingReasons, newDate);
        const resolvedReasons = auto.resolvedReasons;
        if (auto.autoFilledCount > 0) {
          data.restrictionReasons = resolvedReasons;
          localStorage.setItem(`report_${newDate}`, JSON.stringify(data));
          console.log(`🔄 Carregadas ${auto.autoFilledCount} restrições anteriores para ${newDate}`);
        }

        setEquipmentData(data.equipment || {});
        setFuelData(data.fuel || DEFAULT_FUEL);
        setStabilityData(data.stability || DEFAULT_STABILITY);
        setPersonnelData(data.personnel || DEFAULT_PERSONNEL);
        setAguadaData(data.aguada || DEFAULT_AGUADA);
        setRestrictionReasons(resolvedReasons);
        setEductorStatuses(data.eductorStatuses || {});
        setIsisOverrides(data.isisOverrides || {});
        if (data.customIsisEntries && Array.isArray(data.customIsisEntries)) {
          setCustomIsisEntries(data.customIsisEntries);
          localStorage.setItem('custom_isis_entries', JSON.stringify(data.customIsisEntries));
        }
        if (data.editedIsisEntries && typeof data.editedIsisEntries === 'object') {
          setEditedIsisEntries(data.editedIsisEntries);
          localStorage.setItem('edited_isis_entries', JSON.stringify(data.editedIsisEntries));
        }
        if (data.removedIsisChannels && Array.isArray(data.removedIsisChannels)) {
          setRemovedIsisChannels(data.removedIsisChannels);
          localStorage.setItem('removed_isis_channels', JSON.stringify(data.removedIsisChannels));
        }
        setCorteSoldaList(data.corteSoldaList || []);
        setCavExercises(data.cavExercises || []);
        if (data.phoneDirectory) setPhoneDirectory(data.phoneDirectory);
        if (data.customEquipments && Array.isArray(data.customEquipments)) {
          setCustomEquipments(prev => {
            const map = new Map(prev.map(e => [e.name.toLowerCase(), e]));
            data.customEquipments!.forEach(item => {
              map.set(item.name.toLowerCase(), item);
            });
            const merged = Array.from(map.values());
            localStorage.setItem('custom_equipments', JSON.stringify(merged));
            return merged;
          });
        }
        if (data.removedEquipments && Array.isArray(data.removedEquipments)) {
          setRemovedEquipments(data.removedEquipments);
          localStorage.setItem('removed_equipments', JSON.stringify(data.removedEquipments));
        }
        setLogs(data.logs || []);
        const loadedNotes = (data.serviceNotes !== undefined && data.serviceNotes !== '')
          ? data.serviceNotes
          : (localStorage.getItem('service_notes') || '');
        setServiceNotes(loadedNotes);
        console.log('✅ Dados carregados para', newDate);
      } catch (e) { console.error(e); }
    } else {
      // Nova data sem relatório prévio:
      // Busca o relatório anterior mais recente para dar continuidade às outras abas operacionais
      const priorReport = getPriorReport(newDate);

      // Status dos equipamentos ZERADOS com uma nova data (conforme solicitado pelo usuário):
      // Inicia como objeto vazio {} para que todos os equipamentos voltem ao status inicial padrão (Disponível / Verde)
      const seedEquipment: EquipmentData = {};

      // A aba Tabela de Serviço também ZERA com a nova data (conforme solicitado pelo usuário):
      // Nomes dos militares na supervisão e quartos de serviço iniciam em branco (zerados)
      const seedPersonnel: PersonnelData = {
        supervisorMO: '',
        supervisorEL: '',
        fielCav: '',
        encarregadoMaquinas: '',
        auxiliares: ['', '', ''],
        patrulha: ['', '', '']
      };

      // Apenas as informações contidas no campo "Anotações do Serviço" devem ser salvas e recarregadas automaticamente:
      const seedServiceNotes = (serviceNotes && serviceNotes.trim().length > 0)
        ? serviceNotes
        : (priorReport?.serviceNotes || localStorage.getItem('service_notes') || '');

      // As outras abas continuam com as mesmas funções (continuidade normal):
      const seedFuel = priorReport?.fuel ? { ...priorReport.fuel } : DEFAULT_FUEL;
      const seedStability = priorReport?.stability ? { ...priorReport.stability } : DEFAULT_STABILITY;
      const seedAguada = priorReport?.aguada ? { ...priorReport.aguada } : DEFAULT_AGUADA;
      const seedEductors = priorReport?.eductorStatuses ? { ...priorReport.eductorStatuses } : {};
      const seedIsis = priorReport?.isisOverrides ? { ...priorReport.isisOverrides } : {};
      const seedDirectory = priorReport?.phoneDirectory || phoneDirectory;

      // E as informações da aba restrições ficam salvas/preservadas do histórico/relatório anterior,
      // para não precisar reescrevê-las caso o equipamento persista com o mesmo status no dia seguinte:
      const masterReasonsStr = localStorage.getItem('master_equipment_reasons');
      const masterReasons = masterReasonsStr ? JSON.parse(masterReasonsStr) : {};
      const seedReasons: Record<string, string> = {
        ...(priorReport?.restrictionReasons || {}),
        ...masterReasons
      };
      const masterDetailStr = localStorage.getItem('master_equipment_restrictions_detail');
      if (masterDetailStr) {
        try {
          const detail = JSON.parse(masterDetailStr);
          Object.entries(detail).forEach(([item, val]: [string, any]) => {
            if (val?.reason && !seedReasons[item]) {
              seedReasons[item] = val.reason;
            }
          });
        } catch (e) {
          console.error('Erro ao mesclar detalhes de restrição:', e);
        }
      }

      setEquipmentData(seedEquipment);
      setFuelData(seedFuel);
      setStabilityData(seedStability);
      setPersonnelData(seedPersonnel);
      setAguadaData(seedAguada);
      setRestrictionReasons(seedReasons);
      setEductorStatuses(seedEductors);
      setIsisOverrides(seedIsis);
      setCorteSoldaList([]);
      setCavExercises([]);
      setLogs([]);
      setServiceNotes(seedServiceNotes);
      if (seedServiceNotes) {
        localStorage.setItem('service_notes', seedServiceNotes);
      }

      // Persiste o novo relatório com equipamentos e tabela de serviço zerados, e restrições e anotações preservadas
      const newReport: DailyReport = {
        date: newDate,
        equipment: seedEquipment,
        fuel: seedFuel,
        stability: seedStability,
        personnel: seedPersonnel,
        aguada: seedAguada,
        restrictionReasons: seedReasons,
        eductorStatuses: seedEductors,
        isisOverrides: seedIsis,
        customIsisEntries,
        editedIsisEntries,
        removedIsisChannels,
        corteSoldaList: [],
        cavExercises: [],
        phoneDirectory: seedDirectory,
        logs: [],
        serviceNotes: seedServiceNotes,
        customEquipments,
        removedEquipments
      };
      localStorage.setItem(`report_${newDate}`, JSON.stringify(newReport));
      console.log('🆕 Novo relatório inicializado com equipamentos e tabela de serviço zerados, anotações e restrições salvas para', newDate);
    }
  };

  const saveData = (updates: Partial<DailyReport>) => {
    let nextEquipment = updates.equipment !== undefined ? updates.equipment : equipmentData;
    let nextFuel = updates.fuel !== undefined ? updates.fuel : fuelData;
    let nextAguada = updates.aguada !== undefined ? updates.aguada : aguadaData;
    let nextCustomEquipments = updates.customEquipments !== undefined ? updates.customEquipments : customEquipments;
    let nextRemovedEquipments = updates.removedEquipments !== undefined ? updates.removedEquipments : removedEquipments;

    // Sincronização 1: Atualizar Cargas (Aba Fuel -> water) com o valor da Sondagem Atual (C) do Aguada
    if (updates.aguada && updates.aguada.tanquesAtuais) {
      const totalC = updates.aguada.tanquesAtuais.reduce((sum, t) => sum + (typeof t.sondagem === 'number' ? t.sondagem : 0), 0);
      nextFuel = { ...nextFuel, water: totalC };
    }

    // Sincronização 2: Atualizar BAG de serviço na aba Aguada quando o status dos Equipamentos mudar
    if (updates.equipment) {
      const activeBags = ['BAG 1', 'BAG 2', 'BAG 3', 'BAG 4'].filter(bag => {
        const st = updates.equipment![bag];
        return st === EquipmentStatus.IN_SERVICE || st === EquipmentStatus.IN_LINE;
      });
      const activeBagsStr = activeBags.length > 0 ? activeBags.join(', ') + ' (EM SERVIÇO / NA LINHA)' : 'NENHUMA BAG EM SERVIÇO';
      nextAguada = {
        ...nextAguada,
        bagSvc: {
          ...nextAguada.bagSvc,
          nivel: activeBagsStr
        }
      };
    }

    // Sincronização 3: Atualizar Fiel da Aguada com o militar de Patrulha no turno 16:00 às 20:00
    if (updates.personnel && updates.personnel.patrulha && updates.personnel.patrulha[2]) {
      nextAguada = {
        ...nextAguada,
        fielAguadaNome: updates.personnel.patrulha[2]
      };
    }

    if (updates.equipment) setEquipmentData(nextEquipment);
    if (updates.fuel || updates.aguada) setFuelData(nextFuel);
    if (updates.stability) setStabilityData(updates.stability);
    if (updates.personnel) setPersonnelData(updates.personnel);
    if (updates.aguada || updates.equipment || updates.personnel) setAguadaData(nextAguada);
    if (updates.restrictionReasons) setRestrictionReasons(updates.restrictionReasons);
    if (updates.eductorStatuses) setEductorStatuses(updates.eductorStatuses);
    if (updates.corteSoldaList) setCorteSoldaList(updates.corteSoldaList);
    if (updates.cavExercises) setCavExercises(updates.cavExercises);
    if (updates.customEquipments) {
      setCustomEquipments(updates.customEquipments);
      localStorage.setItem('custom_equipments', JSON.stringify(updates.customEquipments));
    }
    if (updates.removedEquipments) {
      setRemovedEquipments(updates.removedEquipments);
      localStorage.setItem('removed_equipments', JSON.stringify(updates.removedEquipments));
    }
    if (updates.phoneDirectory) {
      setPhoneDirectory(updates.phoneDirectory);
      localStorage.setItem('ship_phone_directory', JSON.stringify(updates.phoneDirectory));
    }
    if (updates.isisOverrides !== undefined) {
      setIsisOverrides(updates.isisOverrides);
      localStorage.setItem('master_isis_overrides', JSON.stringify(updates.isisOverrides));
    }
    if (updates.customIsisEntries !== undefined) {
      setCustomIsisEntries(updates.customIsisEntries);
      localStorage.setItem('custom_isis_entries', JSON.stringify(updates.customIsisEntries));
    }
    if (updates.editedIsisEntries !== undefined) {
      setEditedIsisEntries(updates.editedIsisEntries);
      localStorage.setItem('edited_isis_entries', JSON.stringify(updates.editedIsisEntries));
    }
    if (updates.removedIsisChannels !== undefined) {
      setRemovedIsisChannels(updates.removedIsisChannels);
      localStorage.setItem('removed_isis_channels', JSON.stringify(updates.removedIsisChannels));
    }
    if (updates.logs) setLogs(updates.logs);
    if (updates.serviceNotes !== undefined) {
      setServiceNotes(updates.serviceNotes);
      localStorage.setItem('service_notes', updates.serviceNotes);
    }

    const report: DailyReport = {
      date: selectedDate,
      equipment: nextEquipment,
      fuel: nextFuel,
      stability: updates.stability !== undefined ? updates.stability : stabilityData,
      personnel: updates.personnel !== undefined ? updates.personnel : personnelData,
      aguada: nextAguada,
      restrictionReasons: updates.restrictionReasons !== undefined ? updates.restrictionReasons : restrictionReasons,
      eductorStatuses: updates.eductorStatuses !== undefined ? updates.eductorStatuses : eductorStatuses,
      isisOverrides: updates.isisOverrides !== undefined ? updates.isisOverrides : isisOverrides,
      customIsisEntries: updates.customIsisEntries !== undefined ? updates.customIsisEntries : customIsisEntries,
      editedIsisEntries: updates.editedIsisEntries !== undefined ? updates.editedIsisEntries : editedIsisEntries,
      removedIsisChannels: updates.removedIsisChannels !== undefined ? updates.removedIsisChannels : removedIsisChannels,
      corteSoldaList: updates.corteSoldaList !== undefined ? updates.corteSoldaList : corteSoldaList,
      cavExercises: updates.cavExercises !== undefined ? updates.cavExercises : cavExercises,
      phoneDirectory: updates.phoneDirectory !== undefined ? updates.phoneDirectory : phoneDirectory,
      logs: updates.logs !== undefined ? updates.logs : logs,
      serviceNotes: updates.serviceNotes !== undefined ? updates.serviceNotes : serviceNotes,
      customEquipments: nextCustomEquipments,
      removedEquipments: nextRemovedEquipments
    };
    localStorage.setItem(`report_${selectedDate}`, JSON.stringify(report));
    console.log('💾 Relatório atualizado e salvo:', selectedDate);

    if (updates.restrictionReasons) {
      const masterReasonsStr = localStorage.getItem('master_equipment_reasons');
      const masterReasons = masterReasonsStr ? JSON.parse(masterReasonsStr) : {};
      const newMaster = { ...masterReasons, ...updates.restrictionReasons };
      localStorage.setItem('master_equipment_reasons', JSON.stringify(newMaster));

      const masterDetailStr = localStorage.getItem('master_equipment_restrictions_detail');
      const masterDetail = masterDetailStr ? JSON.parse(masterDetailStr) : {};
      Object.entries(updates.restrictionReasons).forEach(([item, reason]) => {
        if (reason && reason.trim() !== '') {
          masterDetail[item] = {
            reason: reason.trim(),
            status: nextEquipment[item] || equipmentData[item],
            lastDate: selectedDate,
            updatedAt: new Date().toISOString()
          };
        }
      });
      localStorage.setItem('master_equipment_restrictions_detail', JSON.stringify(masterDetail));
    }
  };

  // Handler para zerar os status de todos os equipamentos da data (volta todos ao padrão AVAILABLE / Verde)
  // Preservando todas as descrições e histórico da aba de restrições
  const handleResetEquipmentStatuses = () => {
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: 'TODOS OS EQUIPAMENTOS',
      timestamp: new Date().toISOString(),
      oldStatus: EquipmentStatus.UNAVAILABLE,
      newStatus: EquipmentStatus.AVAILABLE,
      user: 'STATUS ZERADOS'
    };
    saveData({
      equipment: {},
      logs: [...logs, newLog]
    });
    console.log('🔄 Todos os status dos equipamentos foram zerados para a data:', selectedDate);
  };

  const handleStatusChange = (name: string) => {
    const statusOrder = [
      EquipmentStatus.AVAILABLE, 
      EquipmentStatus.IN_LINE, 
      EquipmentStatus.IN_SERVICE, 
      EquipmentStatus.RESTRICTED, 
      EquipmentStatus.UNAVAILABLE
    ];
    const oldStatus = equipmentData[name] || EquipmentStatus.AVAILABLE;
    const nextIdx = (statusOrder.indexOf(oldStatus) + 1) % statusOrder.length;
    const nextStatus = statusOrder[nextIdx];
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: name,
      timestamp: new Date().toISOString(),
      oldStatus,
      newStatus: nextStatus,
      user: 'CENTRO DE COMANDO'
    };

    let nextReasons = { ...restrictionReasons };
    // Se o equipamento foi colocado em RESTRICTED ou UNAVAILABLE e não possui motivo escrito hoje,
    // carrega automaticamente o motivo do histórico anterior mais recente
    if (nextStatus === EquipmentStatus.RESTRICTED || nextStatus === EquipmentStatus.UNAVAILABLE) {
      if (!nextReasons[name] || nextReasons[name].trim() === '') {
        const priorInfo = getPreviousRestrictionInfo(name, selectedDate, nextStatus);
        if (priorInfo && priorInfo.reason) {
          nextReasons[name] = priorInfo.reason;
        }
      }
    }

    saveData({ 
      equipment: { ...equipmentData, [name]: nextStatus }, 
      restrictionReasons: nextReasons,
      logs: [...logs, newLog] 
    });
  };

  const handleEductorToggle = (id: string) => {
    const newStatuses = { ...eductorStatuses, [id]: !(eductorStatuses[id] !== false) };
    saveData({ eductorStatuses: newStatuses });
  };

  const handleReasonChange = (item: string, reason: string) => {
    const newReasons = { ...restrictionReasons, [item]: reason };
    setRestrictionReasons(newReasons);
    saveData({ restrictionReasons: newReasons });
    saveMasterRestriction(item, reason, equipmentData[item], selectedDate);
  };

  const handleSyncRestrictionsFromPreviousDay = () => {
    const priorReport = getPriorReport(selectedDate);
    const masterReasonsStr = localStorage.getItem('master_equipment_reasons');
    const masterReasons = masterReasonsStr ? JSON.parse(masterReasonsStr) : {};
    const auto = resolveAutoRestrictions(equipmentData, {}, selectedDate);
    const merged = { 
      ...(priorReport?.restrictionReasons || {}),
      ...masterReasons,
      ...restrictionReasons, 
      ...auto.resolvedReasons 
    };
    setRestrictionReasons(merged);
    saveData({ restrictionReasons: merged });
    console.log('🔄 Sincronização forçada concluída com dia anterior:', merged);
  };

  const handleIsisOverride = (channel: string, translation: string) => {
    const newOverrides = { ...isisOverrides, [channel]: translation };
    const nextCustom = customIsisEntries.some(e => e.channel === channel)
      ? customIsisEntries.map(e => (e.channel === channel ? { ...e, translation } : e))
      : undefined;

    saveData({
      isisOverrides: newOverrides,
      ...(nextCustom ? { customIsisEntries: nextCustom } : {})
    });
  };

  const handleAddIsisEntry = (entry: IsisEntry) => {
    const nextCustom = [entry, ...customIsisEntries];
    const nextRemoved = removedIsisChannels.filter(ch => ch !== entry.channel);
    saveData({
      customIsisEntries: nextCustom,
      removedIsisChannels: nextRemoved
    });
  };

  const handleEditIsisEntry = (originalChannel: string, isBase: boolean, updated: IsisEntry) => {
    const nextOverrides = { ...isisOverrides };
    if (originalChannel !== updated.channel) {
      delete nextOverrides[originalChannel];
    }
    nextOverrides[updated.channel] = updated.translation;

    if (isBase) {
      const nextEdited = { ...editedIsisEntries, [originalChannel]: updated };
      saveData({
        editedIsisEntries: nextEdited,
        isisOverrides: nextOverrides
      });
    } else {
      const nextCustom = customIsisEntries.map(item =>
        item.channel === originalChannel ? updated : item
      );
      saveData({
        customIsisEntries: nextCustom,
        isisOverrides: nextOverrides
      });
    }
  };

  const handleDeleteIsisEntry = (originalChannel: string, isBase: boolean) => {
    const nextOverrides = { ...isisOverrides };
    if (isBase) {
      const editedEntry = editedIsisEntries[originalChannel];
      if (editedEntry && editedEntry.channel !== originalChannel) {
        delete nextOverrides[editedEntry.channel];
      }
      delete nextOverrides[originalChannel];

      const nextEdited = { ...editedIsisEntries };
      delete nextEdited[originalChannel];

      const nextRemoved = removedIsisChannels.includes(originalChannel)
        ? removedIsisChannels
        : [...removedIsisChannels, originalChannel];

      saveData({
        removedIsisChannels: nextRemoved,
        editedIsisEntries: nextEdited,
        isisOverrides: nextOverrides
      });
    } else {
      delete nextOverrides[originalChannel];
      const nextCustom = customIsisEntries.filter(item => item.channel !== originalChannel);
      saveData({
        customIsisEntries: nextCustom,
        isisOverrides: nextOverrides
      });
    }
  };

  const handleImportIsisEntries = (
    imported: IsisEntry[],
    mode: 'upsert' | 'update_only' | 'replace'
  ): { updated: number; added: number; total: number } => {
    const baseList = getIsisData();

    if (mode === 'replace') {
      const nextOverrides: Record<string, string> = {};
      imported.forEach(item => {
        nextOverrides[item.channel] = item.translation;
      });
      saveData({
        customIsisEntries: imported,
        editedIsisEntries: {},
        removedIsisChannels: baseList.map(b => b.channel),
        isisOverrides: nextOverrides
      });
      return { updated: 0, added: imported.length, total: imported.length };
    }

    const baseByUpper = new Map<string, string>();
    baseList.forEach(b => {
      baseByUpper.set(b.channel.trim().toUpperCase(), b.channel);
    });

    const editedCurrentToSource = new Map<string, string>();
    (Object.entries(editedIsisEntries) as Array<[string, IsisEntry]>).forEach(([sourceKey, editedVal]) => {
      editedCurrentToSource.set(editedVal.channel.trim().toUpperCase(), sourceKey);
    });

    let nextCustom = [...customIsisEntries];
    const nextEdited = { ...editedIsisEntries };
    const nextOverrides = { ...isisOverrides };
    let nextRemoved = [...removedIsisChannels];

    let updated = 0;
    let added = 0;

    imported.forEach(imp => {
      const chUpper = imp.channel.trim().toUpperCase();
      const customIdx = nextCustom.findIndex(c => c.channel.trim().toUpperCase() === chUpper);

      if (customIdx !== -1) {
        nextCustom[customIdx] = imp;
        nextOverrides[imp.channel] = imp.translation;
        updated++;
        return;
      }

      const baseSourceKey = editedCurrentToSource.get(chUpper) || baseByUpper.get(chUpper);
      if (baseSourceKey) {
        nextRemoved = nextRemoved.filter(r => r !== baseSourceKey);
        nextEdited[baseSourceKey] = imp;
        nextOverrides[imp.channel] = imp.translation;
        updated++;
        return;
      }

      if (mode === 'upsert') {
        nextCustom = [imp, ...nextCustom];
        nextOverrides[imp.channel] = imp.translation;
        added++;
      }
    });

    saveData({
      customIsisEntries: nextCustom,
      editedIsisEntries: nextEdited,
      removedIsisChannels: nextRemoved,
      isisOverrides: nextOverrides
    });

    return { updated, added, total: updated + added };
  };

  const handleViewChange = (newView: any) => {
    setView(newView);
    setSidebarOpen(false);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setCustomLogo(base64);
        localStorage.setItem('custom_ship_logo', base64);
      };
      reader.readAsDataURL(file);
    }
  };

  // 📤 Exportar JSON (agora com anotações, corte/solda e lista telefônica)
  const handleExportJSON = () => {
    saveCurrentReport();
    const relatorio: DailyReport = {
      date: selectedDate,
      equipment: equipmentData,
      fuel: fuelData,
      stability: stabilityData,
      personnel: personnelData,
      aguada: aguadaData,
      restrictionReasons,
      eductorStatuses,
      isisOverrides,
      customIsisEntries,
      editedIsisEntries,
      removedIsisChannels,
      corteSoldaList,
      cavExercises,
      phoneDirectory,
      logs,
      serviceNotes,
      customEquipments,
      removedEquipments
    };
    const blob = new Blob([JSON.stringify(relatorio, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_${selectedDate}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 📥 Importar JSON (agora com anotações, corte/solda, exercícios CAV, lista telefônica e equipamentos personalizados)
  const handleImportJSON = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (event: Event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const dados = JSON.parse(e.target?.result as string) as DailyReport;
          if (!dados.date || !dados.equipment || !dados.fuel) {
            alert('Arquivo JSON inválido. Precisa ter os campos: date, equipment, fuel...');
            return;
          }
          const usarDataOriginal = confirm(
            `O arquivo contém dados do dia ${dados.date}. Manter essa data?\n` +
            `(OK = muda para a data do arquivo, Cancelar = mantém data atual)`
          );
          if (usarDataOriginal) {
            updateSelectedDate(dados.date);
          }
          setEquipmentData(dados.equipment);
          setFuelData(dados.fuel);
          setStabilityData(dados.stability);
          setPersonnelData(dados.personnel || DEFAULT_PERSONNEL);
          setAguadaData(dados.aguada || DEFAULT_AGUADA);
          setRestrictionReasons(dados.restrictionReasons || {});
          setEductorStatuses(dados.eductorStatuses || {});
          setIsisOverrides(dados.isisOverrides || {});
          if (dados.customIsisEntries && Array.isArray(dados.customIsisEntries)) {
            setCustomIsisEntries(dados.customIsisEntries);
            localStorage.setItem('custom_isis_entries', JSON.stringify(dados.customIsisEntries));
          }
          if (dados.editedIsisEntries && typeof dados.editedIsisEntries === 'object') {
            setEditedIsisEntries(dados.editedIsisEntries);
            localStorage.setItem('edited_isis_entries', JSON.stringify(dados.editedIsisEntries));
          }
          if (dados.removedIsisChannels && Array.isArray(dados.removedIsisChannels)) {
            setRemovedIsisChannels(dados.removedIsisChannels);
            localStorage.setItem('removed_isis_channels', JSON.stringify(dados.removedIsisChannels));
          }
          setCorteSoldaList(dados.corteSoldaList || []);
          setCavExercises(dados.cavExercises || []);
          if (dados.customEquipments && Array.isArray(dados.customEquipments)) {
            setCustomEquipments(dados.customEquipments);
            localStorage.setItem('custom_equipments', JSON.stringify(dados.customEquipments));
          }
          if (dados.removedEquipments && Array.isArray(dados.removedEquipments)) {
            setRemovedEquipments(dados.removedEquipments);
            localStorage.setItem('removed_equipments', JSON.stringify(dados.removedEquipments));
          }
          if (dados.phoneDirectory) {
            setPhoneDirectory(dados.phoneDirectory);
            localStorage.setItem('ship_phone_directory', JSON.stringify(dados.phoneDirectory));
          }
          setLogs(dados.logs || []);
          setServiceNotes(dados.serviceNotes || '');
          localStorage.setItem(`report_${usarDataOriginal ? dados.date : selectedDate}`, JSON.stringify(dados));
          if (dados.restrictionReasons) {
            const masterReasonsStr = localStorage.getItem('master_equipment_reasons');
            const masterReasons = masterReasonsStr ? JSON.parse(masterReasonsStr) : {};
            localStorage.setItem('master_equipment_reasons', JSON.stringify({ ...masterReasons, ...dados.restrictionReasons }));
          }
          if (dados.isisOverrides) {
            localStorage.setItem('master_isis_overrides', JSON.stringify(dados.isisOverrides));
          }
          alert('Relatório importado com sucesso!');
        } catch (erro) {
          alert('Erro ao ler o arquivo JSON. Verifique o formato.');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const formattedSelectedDate = useMemo(() => {
    const [year, month, day] = selectedDate.split('-');
    const dateObj = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    return dateObj.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  }, [selectedDate]);

  const currentViewLabel = useMemo(() => {
    return NAV_ITEMS.find(item => item.id === view)?.label || view;
  }, [view, NAV_ITEMS]);

  // BARREIRA DE SEGURANÇA TOTAL:
  // Se não estiver autenticado, exibe APENAS a tela de senha.
  // Não renderiza NENHUM dado, gráfico, nome do navio, aba ou característica confidencial.
  if (!isAuthenticated) {
    return (
      <SecurityLockScreen
        onUnlock={() => {
          setSessionAuthenticated(true);
          setIsAuthenticated(true);
          setVaultUnlockedAt(Date.now());
        }}
      />
    );
  }

  if (view === 'tv-mode') {
    const TV_SLIDES = [
      { id: 'phonebook', label: 'Lista Telefônica' },
      { id: 'equipment', label: 'Equipamentos' },
      { id: 'restrictions', label: 'Restrições' },
      { id: 'fuel', label: 'Cargas' },
      { id: 'aguada', label: 'Aguada' },
      { id: 'stability', label: 'Estabilidade' },
      { id: 'eductors', label: 'Edutores' },
      { id: 'cav', label: 'CAV / Solda' },
      { id: 'isis', label: 'ISIS' },
      { id: 'personnel', label: 'Tabela de Serviço' },
    ];

    return (
      <div className="fixed inset-0 bg-slate-950 text-white flex flex-col overflow-hidden z-[100]">
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 custom-scrollbar">
          {TV_SLIDES[currentTvSlide]?.id === 'phonebook' && (
            <PhoneDirectoryPanel 
              entries={phoneDirectory} 
              onUpdateEntries={(newEntries) => saveData({ phoneDirectory: newEntries })} 
            />
          )}
          {TV_SLIDES[currentTvSlide]?.id === 'equipment' && (
            <EquipmentSection 
              categories={allCategories} 
              locations={allLocations}
              customEquipments={customEquipments}
              removedEquipments={removedEquipments}
              data={equipmentData} 
              onStatusChange={handleStatusChange} 
              onAddEquipment={handleAddEquipment}
              onDeleteEquipment={handleDeleteEquipment}
              onRestoreEquipment={handleRestoreEquipment}
              onResetStatuses={handleResetEquipmentStatuses}
            />
          )}
          {TV_SLIDES[currentTvSlide]?.id === 'restrictions' && (
            <RestrictionsPanel 
              data={equipmentData} 
              reasons={restrictionReasons} 
              onReasonChange={handleReasonChange} 
              onPrintSupervision={() => setShowSupervisionPrintView(true)}
              currentDate={selectedDate}
              onSyncPreviousDay={handleSyncRestrictionsFromPreviousDay}
            />
          )}
          {TV_SLIDES[currentTvSlide]?.id === 'fuel' && <FuelPanel fuel={fuelData} fullWidth onChange={(k, v) => saveData({ fuel: {...fuelData, [k]: v}})} />}
          {TV_SLIDES[currentTvSlide]?.id === 'aguada' && <AguadaPanel data={aguadaData} equipmentData={equipmentData} personnelData={personnelData} onChange={(data) => saveData({ aguada: data })} shipName={SHIP_CONFIG.name} selectedDate={formattedSelectedDate} rawSelectedDate={selectedDate} />}
          {TV_SLIDES[currentTvSlide]?.id === 'stability' && <StabilityPanel fuelData={fuelData} data={stabilityData} onChange={(k, v) => saveData({ stability: {...stabilityData, [k]: v}})} />}
          {TV_SLIDES[currentTvSlide]?.id === 'eductors' && <CAVPanel eductorStatuses={eductorStatuses} onStatusToggle={handleEductorToggle} />}
          {TV_SLIDES[currentTvSlide]?.id === 'cav' && <CorteSoldaPanel list={corteSoldaList} onChange={(list) => saveData({ corteSoldaList: list })} readOnly />}
          {TV_SLIDES[currentTvSlide]?.id === 'isis' && (
            <IsisPanel
              overrides={isisOverrides}
              customEntries={customIsisEntries}
              editedEntries={editedIsisEntries}
              removedChannels={removedIsisChannels}
              onOverrideChange={handleIsisOverride}
              onAddEntry={handleAddIsisEntry}
              onEditEntry={handleEditIsisEntry}
              onDeleteEntry={handleDeleteIsisEntry}
              onImportEntries={handleImportIsisEntries}
            />
          )}
          {TV_SLIDES[currentTvSlide]?.id === 'personnel' && (
            <PersonnelView 
              data={personnelData} 
              onChange={(k, v) => saveData({ personnel: { ...personnelData, [k as keyof PersonnelData]: v } })} 
              serviceNotes={serviceNotes} 
              onServiceNotesChange={handleServiceNotesChange} 
            />
          )}
        </div>

        <div className="bg-slate-900/95 backdrop-blur border-t border-slate-800 px-3 py-2 sm:px-5 sm:py-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <ShipLogo className="h-7 sm:h-9 w-auto" customUrl={customLogo} />
            <div className="hidden sm:block">
              <span className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-200 block leading-tight">{SHIP_CONFIG.name}</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase block">{formattedSelectedDate}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto custom-scrollbar py-0.5">
            {TV_SLIDES.map((slide, i) => (
              <button 
                key={slide.id} 
                onClick={() => setCurrentTvSlide(i)} 
                className={`px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-xl font-black text-xs sm:text-sm transition-all uppercase whitespace-nowrap ${
                  currentTvSlide === i 
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 scale-105' 
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {slide.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-1">
            <button 
              onClick={handleLockApp} 
              className="bg-slate-800 hover:bg-slate-700 text-red-400 hover:text-red-300 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl font-black uppercase text-xs transition-all flex items-center gap-1.5 shadow-md border border-slate-700"
              title="Bloquear Modo TV por segurança"
            >
              <Lock size={15} />
              <span className="hidden sm:inline">Bloquear</span>
            </button>

            <button 
              onClick={() => setView('menu-inicial')} 
              className="bg-red-600 hover:bg-red-500 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl font-black uppercase text-xs transition-all flex items-center gap-1.5 shadow-md"
              title="Sair do Modo TV"
            >
              <X size={16} />
              <span className="hidden md:inline">Sair Modo TV</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (showPrintView) {
    return (
      <PrintReport 
        report={{
          date: selectedDate,
          equipment: equipmentData,
          fuel: fuelData,
          stability: stabilityData,
          personnel: personnelData,
          aguada: aguadaData,
          restrictionReasons,
          eductorStatuses,
          isisOverrides,
          corteSoldaList,
          cavExercises,
          logs,
          serviceNotes,
          customEquipments,
          removedEquipments
        }}
        categories={allCategories}
        customLogo={customLogo}
        onClose={() => setShowPrintView(false)}
      />
    );
  }

  if (showSupervisionPrintView) {
    return (
      <PrintSupervisionReport 
        report={{
          date: selectedDate,
          equipment: equipmentData,
          fuel: fuelData,
          stability: stabilityData,
          personnel: personnelData,
          aguada: aguadaData,
          restrictionReasons,
          eductorStatuses,
          isisOverrides,
          corteSoldaList,
          cavExercises,
          logs,
          serviceNotes,
          customEquipments,
          removedEquipments
        }}
        customLogo={customLogo}
        onClose={() => setShowSupervisionPrintView(false)}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100 selection:bg-blue-600 relative overflow-x-hidden">
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[45] lg:hidden animate-in fade-in duration-300"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 w-72 lg:w-80 bg-slate-900 border-r border-slate-800 lg:static transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} print:hidden`}>
        <div className="p-8 flex flex-col h-full overflow-y-auto custom-scrollbar">
          <div className="flex justify-between items-center mb-6 lg:hidden">
            <h2 className="font-black text-slate-500 uppercase text-[10px] tracking-widest">Navegação</h2>
            <button onClick={() => setSidebarOpen(false)} className="p-2 bg-slate-800 rounded-lg text-slate-400">
              <X size={20} />
            </button>
          </div>

          <div className="flex flex-col items-center mb-10">
            <button onClick={() => fileInputRef.current?.click()} className="group relative">
              <ShipLogo className="w-24 h-auto" customUrl={customLogo} />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl flex items-center justify-center">
                <span className="text-[10px] font-black text-white">TROCAR</span>
              </div>
            </button>
            <h1 className="font-black text-xl mt-4 text-center leading-tight uppercase">{SHIP_CONFIG.name}</h1>
          </div>

          <nav className="flex-1 space-y-2">
            {NAV_ITEMS.map(item => (
              <button 
                key={item.id} 
                onClick={() => handleViewChange(item.id as any)} 
                className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl font-black uppercase text-[11px] transition-all ${view === item.id ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-800'}`}
              >
                {item.icon} {item.label}
              </button>
            ))}
          </nav>
          
          <button onClick={() => setView('tv-mode')} className="w-full mt-4 bg-slate-800 hover:bg-slate-700 p-4 rounded-xl font-black uppercase text-[11px] flex items-center gap-3 justify-center transition-all border border-slate-700">
            <Tv size={18} /> Modo TV
          </button>

          <div className="pt-4 mt-4 border-t border-slate-800/80">
            <button 
              onClick={handleLockApp} 
              className="w-full bg-red-950/40 hover:bg-red-900/60 p-3 rounded-xl font-black uppercase text-[11px] flex items-center gap-2.5 justify-center transition-all border border-red-800/40 text-red-300 hover:text-red-100 cursor-pointer"
              title="Bloquear a tela imediatamente"
            >
              <Lock size={15} /> Bloquear Agora
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="px-3 py-2.5 sm:px-8 sm:py-6 border-b border-slate-800/50 flex flex-wrap sm:flex-nowrap items-center justify-between bg-slate-950/40 backdrop-blur-md gap-2 sm:gap-4 print:hidden">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 sm:p-3 bg-slate-900 border border-slate-800 rounded-xl text-blue-500 shadow-lg active:scale-95 transition-all shrink-0"
              aria-label="Abrir menu"
            >
              <Menu size={20} className="sm:w-6 sm:h-6" />
            </button>
            <h2 className="text-sm sm:text-2xl font-black uppercase text-white truncate">{currentViewLabel}</h2>
          </div>
          
          <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap justify-end shrink-0">
            <div className="bg-slate-900 px-2 py-1.5 sm:px-4 sm:py-2 rounded-xl flex items-center gap-1.5 sm:gap-3 border border-slate-800 shadow-inner">
              <Calendar size={12} className="text-blue-500 shrink-0 sm:w-3.5 sm:h-3.5" />
              <input 
                type="date" 
                value={selectedDate} 
                onChange={e => updateSelectedDate(e.target.value)} 
                className="bg-transparent font-black text-white text-[10px] sm:text-xs outline-none w-[95px] sm:w-auto" 
              />
            </div>

            <button
              onClick={() => setShowPrintView(true)}
              className="px-2 py-1.5 sm:px-3 sm:py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[10px] rounded-xl uppercase transition-all flex items-center gap-1 sm:gap-1.5 shadow-md"
              title="Gerar visualização para impressão A4 / Salvar em PDF"
            >
              <Printer size={13} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden xs:inline sm:hidden">PDF</span>
              <span className="hidden sm:inline">Impressão / PDF</span>
            </button>

            <button
              onClick={() => setShowBackupModal(true)}
              className="px-2 py-1.5 sm:px-3 sm:py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-[10px] rounded-xl uppercase transition-all flex items-center gap-1 sm:gap-1.5 border border-slate-700"
              title="Gerenciar backups locais e histórico multidias"
            >
              <Database size={13} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Backups</span>
            </button>

            <button
              onClick={handleLockApp}
              className="px-2 py-1.5 sm:px-3 sm:py-2 bg-red-600/80 hover:bg-red-600 text-white font-black text-[10px] rounded-xl uppercase transition-all flex items-center gap-1 sm:gap-1.5 shadow-md"
              title="Bloquear a tela de comando imediatamente"
            >
              <Lock size={13} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Bloquear</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="px-2 py-1.5 sm:px-3 sm:py-2 bg-blue-600 hover:bg-blue-500 text-white font-black text-[10px] rounded-xl uppercase transition-all flex items-center gap-1 sm:gap-1.5"
              title="Exportar relatório do dia"
            >
              <Upload size={13} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden md:inline">Exportar</span>
            </button>
            <button
              onClick={handleImportJSON}
              className="px-2 py-1.5 sm:px-3 sm:py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] rounded-xl uppercase transition-all flex items-center gap-1 sm:gap-1.5"
              title="Importar relatório"
            >
              <Download size={13} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden md:inline">Importar</span>
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-12 space-y-4 sm:space-y-8 lg:space-y-12 custom-scrollbar print:p-0 print:overflow-visible print:h-auto">
          {view === 'menu-inicial' && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8 xl:gap-12">
               <FuelPanel fuel={fuelData} onChange={(k, v) => saveData({ fuel: {...fuelData, [k]: v}})} />
               <StabilityPanel fuelData={fuelData} data={stabilityData} onChange={(k, v) => saveData({ stability: {...stabilityData, [k]: v}})} />
               <StatusCharts data={equipmentData} />
               <ActivityLog logs={logs} />
            </div>
          )}
          {view === 'phonebook' && (
            <PhoneDirectoryPanel 
              entries={phoneDirectory} 
              onUpdateEntries={(newEntries) => saveData({ phoneDirectory: newEntries })} 
            />
          )}
          {view === 'equipment' && (
            <EquipmentSection 
              categories={allCategories} 
              locations={allLocations}
              customEquipments={customEquipments}
              removedEquipments={removedEquipments}
              data={equipmentData} 
              onStatusChange={handleStatusChange} 
              onAddEquipment={handleAddEquipment}
              onDeleteEquipment={handleDeleteEquipment}
              onRestoreEquipment={handleRestoreEquipment}
              onResetStatuses={handleResetEquipmentStatuses}
            />
          )}
          {view === 'fuel' && <FuelPanel fuel={fuelData} fullWidth onChange={(k, v) => saveData({ fuel: {...fuelData, [k]: v}})} />}
          {view === 'aguada' && (
            <AguadaPanel 
              data={aguadaData} 
              equipmentData={equipmentData}
              personnelData={personnelData}
              onChange={(data) => saveData({ aguada: data })} 
              shipName={SHIP_CONFIG.name}
              selectedDate={formattedSelectedDate}
              rawSelectedDate={selectedDate}
            />
          )}
          {view === 'stability' && <StabilityPanel fuelData={fuelData} data={stabilityData} onChange={(k, v) => saveData({ stability: {...stabilityData, [k]: v}})} />}
          {view === 'eductors' && <CAVPanel eductorStatuses={eductorStatuses} onStatusToggle={handleEductorToggle} />}
          {view === 'cav' && (
            <CorteSoldaPanel 
              list={corteSoldaList} 
              onChange={(list) => saveData({ corteSoldaList: list })} 
            />
          )}
          {view === 'restrictions' && (
            <RestrictionsPanel 
              data={equipmentData} 
              reasons={restrictionReasons} 
              onReasonChange={handleReasonChange} 
              onPrintSupervision={() => setShowSupervisionPrintView(true)}
              currentDate={selectedDate}
              onSyncPreviousDay={handleSyncRestrictionsFromPreviousDay}
            />
          )}
          {view === 'isis' && (
            <IsisPanel
              overrides={isisOverrides}
              customEntries={customIsisEntries}
              editedEntries={editedIsisEntries}
              removedChannels={removedIsisChannels}
              onOverrideChange={handleIsisOverride}
              onAddEntry={handleAddIsisEntry}
              onEditEntry={handleEditIsisEntry}
              onDeleteEntry={handleDeleteIsisEntry}
              onImportEntries={handleImportIsisEntries}
            />
          )}
          {view === 'personnel' && (
            <PersonnelView 
              data={personnelData} 
              onChange={(k, v) => saveData({ personnel: { ...personnelData, [k as keyof PersonnelData]: v } })} 
              serviceNotes={serviceNotes} 
              onServiceNotesChange={handleServiceNotesChange} 
            />
          )}
        </div>
      </main>

      {showBackupModal && (
        <BackupManagerModal 
          currentDate={selectedDate}
          onSelectDate={(newDate) => updateSelectedDate(newDate)}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleLogoUpload}
      />
    </div>
  );
};

export default App;
