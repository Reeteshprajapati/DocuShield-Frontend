import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Search,
  ArrowRightLeft,
  ChevronRight,
  Lock,
  Printer,
  QrCode,
  Inbox,
  Map,
  Wand2,
  Trash2,
  AlertTriangle,
  Sparkles,
  Tag
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { storageService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../context/ToastContext';

export const StorageMap = () => {
  const { user } = useAuth();
  const canRelocateDocs = ['Admin', 'QA', 'QA Manager', 'Document Controller', 'Archivist / Doer'].includes(user?.role);
  const canManageLocations = ['Admin', 'QA', 'QA Manager', 'Document Controller'].includes(user?.role);
  const navigate = useNavigate();

  const [locations, setLocations] = useState([]);
  const [selectedPlant, setSelectedPlant] = useState('');
  const [loading, setLoading] = useState(true);

  // Interactive 4-panel drill-down state (PDF Slide 30)
  const [viewLayout, setViewLayout] = useState('drilldown'); // 'drilldown' | 'areas'
  const [colorBy, setColorBy] = useState('fill'); // 'fill' | 'type' | 'retention' | 'availability'
  const [activeRoomKey, setActiveRoomKey] = useState('');
  const [activeAisleKey, setActiveAisleKey] = useState('');
  const [activeRackKey, setActiveRackKey] = useState('');

  // Selected Set / Bin modal state
  const [selectedBin, setSelectedBin] = useState(null);
  const [selectedRack, setSelectedRack] = useState(null);
  const [selectedArea, setSelectedArea] = useState(null);
  const [storedDocs, setStoredDocs] = useState([]);
  const [binSlots, setBinSlots] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Find on Map modal
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Labels modal
  const [showLabelsModal, setShowLabelsModal] = useState(false);
  const [activeAreaLabels, setActiveAreaLabels] = useState(null);

  // Relocate Document modal
  const [moveDoc, setMoveDoc] = useState(null);
  const [targetLocationId, setTargetLocationId] = useState('');
  const [moveRemarks, setMoveRemarks] = useState('');
  const [isSubmittingMove, setIsSubmittingMove] = useState(false);

  // Insert-at-Position modal (PDF Slide 27)
  const [insertDoc, setInsertDoc] = useState(null);
  const [insertLocId, setInsertLocId] = useState('');
  const [insertPos, setInsertPos] = useState(1);
  const [insertPreview, setInsertPreview] = useState(null);
  const [insertReason, setInsertReason] = useState('Re-filing document into exact sequence position');
  const [isInserting, setIsInserting] = useState(false);

  // Location Generator Wizard Modal (PDF Slide 26)
  const [showWizardModal, setShowWizardModal] = useState(false);
  const [wizardForm, setWizardForm] = useState({
    building: 'Plant-2',
    area: 'Archive Room 1',
    room: '301',
    aisleStart: 'A',
    aisleEnd: 'B',
    racksPerAisle: 2,
    sectionsPerRack: 2,
    setsPerSection: 3,
    defaultCapacity: 19,
    department: 'Quality Assurance',
    storageClass: 'Archive'
  });
  const [wizardPreview, setWizardPreview] = useState(null);
  const [wizardLoading, setWizardLoading] = useState(false);

  const fetchStorageData = async () => {
    try {
      setLoading(true);
      const locRes = await storageService.getLocations();
      if (locRes.success && locRes.data) {
        setLocations(locRes.data);
      }
    } catch (err) {
      console.error('Storage map fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStorageData();
  }, []);

  const availablePlants = useMemo(() => {
    const list = Array.from(new Set(locations.map((l) => l.building))).filter(Boolean);
    return list.sort();
  }, [locations]);

  useEffect(() => {
    if (availablePlants.length > 0 && (!selectedPlant || !availablePlants.includes(selectedPlant))) {
      setSelectedPlant(availablePlants[0]);
    }
  }, [availablePlants, selectedPlant]);

  const plantLocations = useMemo(
    () => locations.filter((l) => l.building === selectedPlant),
    [locations, selectedPlant]
  );

  // Group into Room/Area -> Aisle -> Rack -> Section -> Sets
  const roomGroups = useMemo(() => {
    const map = {};
    plantLocations.forEach((loc) => {
      const roomName = loc.area || `Room ${loc.room || '101'}`;
      const aisle = loc.aisle || 'A';
      const rack = loc.rack || 'R-01';
      const section = loc.section || `S${(loc.shelf || '1').replace(/\D/g, '') || '1'}`;

      if (!map[roomName]) {
        map[roomName] = {
          name: roomName,
          deptTag: (loc.department || 'GEN').substring(0, 3).toUpperCase(),
          isRestricted: loc.isRestricted || /qc/i.test(loc.department || '') || /qc/i.test(roomName),
          totalOccupancy: 0,
          totalCapacity: 0,
          aisles: {}
        };
      }
      map[roomName].totalOccupancy += loc.currentOccupancy || 0;
      map[roomName].totalCapacity += loc.capacity || 25;

      if (!map[roomName].aisles[aisle]) {
        map[roomName].aisles[aisle] = {
          name: aisle,
          totalOccupancy: 0,
          totalCapacity: 0,
          racks: {}
        };
      }
      map[roomName].aisles[aisle].totalOccupancy += loc.currentOccupancy || 0;
      map[roomName].aisles[aisle].totalCapacity += loc.capacity || 25;

      if (!map[roomName].aisles[aisle].racks[rack]) {
        map[roomName].aisles[aisle].racks[rack] = {
          name: rack,
          department: loc.department || 'General',
          totalOccupancy: 0,
          totalCapacity: 0,
          sections: {},
          bins: []
        };
      }
      map[roomName].aisles[aisle].racks[rack].totalOccupancy += loc.currentOccupancy || 0;
      map[roomName].aisles[aisle].racks[rack].totalCapacity += loc.capacity || 25;

      const cap = loc.capacity || 25;
      const occ = loc.currentOccupancy || 0;
      const occupancyPercent = cap > 0 ? Math.round((occ / cap) * 100) : 0;
      const setItem = {
        ...loc,
        id: loc._id,
        label: loc.bin.startsWith('B') ? loc.bin : `${loc.bin}`,
        fullLabel: loc.setCode || loc.bin,
        occupancyPercent,
        isRebalance: occupancyPercent >= 90
      };

      map[roomName].aisles[aisle].racks[rack].bins.push(setItem);
      if (!map[roomName].aisles[aisle].racks[rack].sections[section]) {
        map[roomName].aisles[aisle].racks[rack].sections[section] = [];
      }
      map[roomName].aisles[aisle].racks[rack].sections[section].push(setItem);
    });

    return Object.values(map);
  }, [plantLocations]);

  // Synchronize drill-down defaults
  useEffect(() => {
    if (roomGroups.length === 0) return;
    const room = roomGroups.find((r) => r.name === activeRoomKey) || roomGroups[0];
    if (room.name !== activeRoomKey) setActiveRoomKey(room.name);

    const aislesList = Object.values(room.aisles);
    const aisle = aislesList.find((a) => a.name === activeAisleKey) || aislesList[0];
    if (aisle && aisle.name !== activeAisleKey) setActiveAisleKey(aisle.name);

    if (aisle) {
      const racksList = Object.values(aisle.racks);
      const rack = racksList.find((rk) => rk.name === activeRackKey) || racksList[0];
      if (rack && rack.name !== activeRackKey) setActiveRackKey(rack.name);
    }
  }, [roomGroups, activeRoomKey, activeAisleKey, activeRackKey]);

  const activeRoom = roomGroups.find((r) => r.name === activeRoomKey) || roomGroups[0];
  const activeAisles = activeRoom ? Object.values(activeRoom.aisles) : [];
  const activeAisle = activeAisles.find((a) => a.name === activeAisleKey) || activeAisles[0];
  const activeRacks = activeAisle ? Object.values(activeAisle.racks) : [];
  const activeRack = activeRacks.find((rk) => rk.name === activeRackKey) || activeRacks[0];

  const getColorClassForSet = (b) => {
    const pct = b.occupancyPercent || 0;
    if (colorBy === 'availability') {
      return b.currentOccupancy >= (b.capacity || 25)
        ? 'bg-rose-100 text-rose-800 border-rose-300'
        : 'bg-emerald-100 text-emerald-800 border-emerald-300';
    }
    if (colorBy === 'retention') {
      return (b.dueDestructionCount || 0) > 0
        ? 'bg-rose-100 text-rose-900 border-rose-400 font-bold'
        : 'bg-teal-50 text-teal-900 border-teal-200';
    }
    if (colorBy === 'type') {
      if ((b.dominantType || '').includes('BMR')) return 'bg-teal-100 text-teal-900 border-teal-300';
      if ((b.dominantType || '').includes('BPR')) return 'bg-slate-800 text-white border-slate-900';
      if ((b.dominantType || '').includes('SOP')) return 'bg-orange-100 text-orange-900 border-orange-300';
      return 'bg-slate-100 text-slate-700 border-slate-200';
    }
    // Default Fill %
    if (pct === 0) return 'bg-slate-100 text-slate-500 border-slate-200';
    if (pct < 70) return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    if (pct <= 90) return 'bg-amber-100 text-amber-900 border-amber-300';
    return 'bg-rose-100 text-rose-900 border-2 border-rose-400 font-bold';
  };

  // Rebalance Alerts (>90% full)
  const rebalanceSuggestions = useMemo(() => {
    return locations
      .filter((l) => l.capacity > 0 && (l.currentOccupancy || 0) / l.capacity >= 0.9)
      .slice(0, 3);
  }, [locations]);

  const handleSelectBin = async (bin, rack, area) => {
    setSelectedBin(bin);
    setSelectedRack(rack);
    setSelectedArea(area);
    setModalOpen(true);
    setLoadingDocs(true);

    try {
      const res = await storageService.getLocationById(bin._id || bin.id);
      if (res.success && res.data) {
        setStoredDocs(res.data.storedDocuments || []);
        setBinSlots(res.data.slots || []);
      } else {
        setStoredDocs([]);
        setBinSlots([]);
      }
    } catch (err) {
      setStoredDocs([]);
      setBinSlots([]);
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleDeleteEmptyBin = async () => {
    if (!selectedBin) return;
    try {
      const res = await storageService.deleteLocation(selectedBin._id || selectedBin.id);
      if (res.success) {
        toast.success('Empty storage set removed from map');
        setModalOpen(false);
        fetchStorageData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete non-empty set');
    }
  };

  const handleExecuteMove = async (e) => {
    e.preventDefault();
    if (!moveDoc || !targetLocationId) return;

    try {
      setIsSubmittingMove(true);
      const res = await storageService.moveDocument(moveDoc._id, targetLocationId, moveRemarks);
      if (res.success) {
        toast.success(
          res.data?.relabelTask
            ? `Moved! Re-label Task ${res.data.relabelTask.taskNumber} created for shifted binders.`
            : 'Document relocated successfully'
        );
        setMoveDoc(null);
        setMoveRemarks('');
        setTargetLocationId('');
        await fetchStorageData();
        if (selectedBin?._id || selectedBin?.id) {
          handleSelectBin(selectedBin, selectedRack, selectedArea);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to move document');
    } finally {
      setIsSubmittingMove(false);
    }
  };

  const handlePreviewInsert = async () => {
    if (!insertLocId || !insertPos) return;
    try {
      const res = await storageService.previewInsertPosition(insertLocId, insertPos);
      if (res.success) setInsertPreview(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Preview failed');
    }
  };

  const handleConfirmInsert = async (e) => {
    e.preventDefault();
    if (!insertDoc || !insertLocId) return;
    try {
      setIsInserting(true);
      const res = await storageService.insertAtPosition({
        documentId: insertDoc._id,
        locationId: insertLocId,
        targetPosition: insertPos,
        reason: insertReason
      });
      if (res.success) {
        toast.success('Document inserted at position & Re-label Task generated!');
        setInsertDoc(null);
        setInsertPreview(null);
        await fetchStorageData();
        if (selectedBin?._id || selectedBin?.id) {
          handleSelectBin(selectedBin, selectedRack, selectedArea);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Insert failed');
    } finally {
      setIsInserting(false);
    }
  };

  const handleWizardPreviewOrSave = async (previewOnly) => {
    try {
      setWizardLoading(true);
      const res = await storageService.generateLocations({
        ...wizardForm,
        racksPerAisle: Number(wizardForm.racksPerAisle),
        sectionsPerRack: Number(wizardForm.sectionsPerRack),
        setsPerSection: Number(wizardForm.setsPerSection),
        defaultCapacity: Number(wizardForm.defaultCapacity),
        previewOnly
      });
      if (res.success) {
        if (previewOnly) {
          setWizardPreview(res.data);
        } else {
          toast.success(res.message || 'Locations generated successfully!');
          setShowWizardModal(false);
          setWizardPreview(null);
          fetchStorageData();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Wizard generation failed');
    } finally {
      setWizardLoading(false);
    }
  };

  const handlePrintA4Labels = (area) => {
    setActiveAreaLabels(area);
    setShowLabelsModal(true);
  };

  return (
    <div className="space-y-5 pb-12 font-sans">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Interactive Storage Map & Location Hierarchy
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Drill down: Building › Room › Aisle › Rack › Section › Set › Position. Colour-coded & gap-free.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availablePlants.length > 0 && (
            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              {availablePlants.map((plant) => (
                <button
                  key={plant}
                  onClick={() => setSelectedPlant(plant)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    selectedPlant === plant
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  {plant}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <button
              onClick={() => setViewLayout('drilldown')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                viewLayout === 'drilldown' ? 'bg-orange-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              4-Panel Map
            </button>
            <button
              onClick={() => setViewLayout('areas')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                viewLayout === 'areas' ? 'bg-orange-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              All Racks
            </button>
          </div>

          {canManageLocations && (
            <button
              onClick={() => setShowWizardModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" /> Location Wizard
            </button>
          )}

          <button
            onClick={() => setShowSearchModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span>Locate</span>
          </button>
        </div>
      </div>

      {/* Rebalance Alert Banner (PDF Slide 29 & 30) */}
      {rebalanceSuggestions.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Rebalance Hint:</strong>{' '}
              {rebalanceSuggestions.map((s) => `${s.setCode || s.code} (${s.currentOccupancy}/${s.capacity})`).join(', ')} exceeded 90% capacity. Move superseded records to free slots.
            </span>
          </div>
          <button
            onClick={() => navigate('/physical/relabel-tasks')}
            className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold text-[11px] hover:bg-amber-700 cursor-pointer shrink-0"
          >
            View Re-label Tasks
          </button>
        </div>
      )}

      {/* Color-By Controls & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-200 font-semibold">
          <span>{selectedPlant || 'Plant'}</span>
          {activeRoom && <span>› {activeRoom.name}</span>}
          {activeAisle && <span>› Aisle {activeAisle.name}</span>}
          {activeRack && <span>› Rack {activeRack.name}</span>}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-semibold mr-1">Colour by:</span>
          {[
            { id: 'fill', label: 'Fill %' },
            { id: 'type', label: 'Document type' },
            { id: 'retention', label: 'Retention status' },
            { id: 'availability', label: 'Availability' }
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => setColorBy(mode.id)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                colorBy === mode.id
                  ? 'bg-slate-900 dark:bg-orange-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-PANEL INTERACTIVE DRILL-DOWN VIEW (PDF Slide 30) */}
      {viewLayout === 'drilldown' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* PANEL 1: ROOM FLOOR PLAN */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              1 · Room Floor Plan
            </div>
            <div className="space-y-2">
              {roomGroups.map((room) => {
                const pct = room.totalCapacity > 0 ? Math.round((room.totalOccupancy / room.totalCapacity) * 100) : 0;
                const isSelected = activeRoom?.name === room.name;
                return (
                  <button
                    key={room.name}
                    onClick={() => {
                      setActiveRoomKey(room.name);
                      setActiveAisleKey('');
                      setActiveRackKey('');
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/30 ring-2 ring-orange-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                        {room.name}
                        {room.isRestricted && <Lock className="w-3 h-3 text-rose-500" />}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {room.totalOccupancy}/{room.totalCapacity} slots
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-lg font-mono text-xs font-bold ${
                      pct > 90 ? 'bg-rose-100 text-rose-700' : pct >= 70 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                    }`}>
                      {pct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PANEL 2: AISLE */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              2 · Aisles in {activeRoom?.name || 'Room'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {activeAisles.map((aisle) => {
                const pct = aisle.totalCapacity > 0 ? Math.round((aisle.totalOccupancy / aisle.totalCapacity) * 100) : 0;
                const isSelected = activeAisle?.name === aisle.name;
                return (
                  <button
                    key={aisle.name}
                    onClick={() => {
                      setActiveAisleKey(aisle.name);
                      setActiveRackKey('');
                    }}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/30 ring-2 ring-orange-500/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-lg font-black text-slate-900 dark:text-white">Aisle {aisle.name}</div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden my-2">
                      <div
                        className={`h-full rounded-full ${pct > 90 ? 'bg-rose-600' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                      {pct}% ({aisle.totalOccupancy}/{aisle.totalCapacity})
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PANEL 3: RACK FRONT (SECTIONS & SETS) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                3 · Racks (Aisle {activeAisle?.name || 'A'})
              </div>
              {activeRacks.length > 0 && (
                <select
                  value={activeRack?.name || ''}
                  onChange={(e) => setActiveRackKey(e.target.value)}
                  className="text-xs px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 dark:text-white font-semibold"
                >
                  {activeRacks.map((rk) => (
                    <option key={rk.name} value={rk.name}>Rack {rk.name}</option>
                  ))}
                </select>
              )}
            </div>

            {activeRack && (
              <div className="space-y-3">
                {Object.entries(activeRack.sections).map(([secName, sets]) => (
                  <div key={secName} className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-500">Section {secName}</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {sets.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => handleSelectBin(b, activeRack, activeRoom)}
                          className={`p-2 rounded-lg border text-left transition cursor-pointer ${getColorClassForSet(b)} ${
                            selectedBin?.id === b.id ? 'ring-2 ring-slate-900' : ''
                          }`}
                        >
                          <div className="font-mono font-bold text-[11px]">{b.setCode || b.label}</div>
                          <div className="text-[10px] opacity-90">{b.currentOccupancy}/{b.capacity} ({b.occupancyPercent}%)</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PANEL 4: QUICK SET SUMMARY & LABELS */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-xs">
            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              4 · Set Inspector & Labels
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any Set in Panel 3 to inspect numbered slot positions (1..N), see OUT holders, insert at position, or print A4 bin labels.
            </p>
            {activeRoom && (
              <button
                onClick={() => handlePrintA4Labels(activeRoom)}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-orange-600" />
                Print A4 Set / Rack Labels
              </button>
            )}
            <div className="space-y-1.5 text-[11px] pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" /> Under 70% Fill</div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-300" /> 70–90% Fill (OUT badge = Borrowed)</div>
              <div className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-rose-100 border border-rose-400" /> Over 90% Fill (Rebalance)</div>
            </div>
          </div>
        </div>
      ) : (
        /* CLASSIC ALL RACKS VIEW */
        <div className="space-y-4">
          {roomGroups.map((area) => (
            <div key={area.name} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    {area.name}
                    {area.isRestricted && <Lock className="w-3.5 h-3.5 text-rose-500" />}
                  </h2>
                  <p className="text-[11px] text-slate-400">{area.totalOccupancy}/{area.totalCapacity} slots</p>
                </div>
                <button onClick={() => handlePrintA4Labels(area)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Printer className="w-3.5 h-3.5" /> Bin labels
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.values(area.aisles).flatMap((a) => Object.values(a.racks)).map((rk) => (
                  <div key={rk.name} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>Rack {rk.name}</span>
                      <span className="text-slate-400 font-normal">{rk.department}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {rk.bins.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => handleSelectBin(b, rk, area)}
                          className={`p-2 rounded-lg border text-center cursor-pointer ${getColorClassForSet(b)}`}
                        >
                          <div className="font-mono font-bold text-[11px]">{b.setCode || b.label}</div>
                          <div className="text-[10px]">{b.occupancyPercent}%</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: SET SLOT GRID & CONTENTS (PDF Slide 28 & 30) */}
      {modalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl relative my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Set {selectedBin?.setCode || selectedBin?.bin}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">✕</button>
            </div>

            <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-emerald-200">
              {selectedBin?.building} › {selectedArea?.name} › Rack {selectedBin?.rack} › {selectedBin?.setCode || selectedBin?.code}
            </div>

            {/* Visual Slot Grid 1..capacity */}
            {binSlots.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Numbered Slot Grid ({storedDocs.length} / {selectedBin?.capacity || binSlots.length})
                  </span>
                  <span className="text-[11px] text-slate-400">Teal = In place · Amber = OUT · Dashed = Free</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {binSlots.map((slot) => (
                    <button
                      key={slot.slotNumber}
                      type="button"
                      onClick={() => slot.document && navigate(`/documents/${slot.document._id}`)}
                      title={slot.document ? `${slot.document.documentNumber} (${slot.document.physicalStatus})` : 'Free slot'}
                      className={`w-9 h-8 rounded-lg text-[11px] font-mono font-bold transition ${
                        !slot.occupied
                          ? 'border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 bg-transparent'
                          : slot.isOut
                          ? 'bg-amber-500 text-white shadow-2xs cursor-pointer'
                          : 'bg-teal-600 text-white shadow-2xs cursor-pointer hover:bg-teal-700'
                      }`}
                    >
                      {slot.isOut ? 'OUT' : slot.slotNumber}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stored Documents List */}
            <div className="space-y-2 pt-1">
              <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Documents in this Set</h4>
              {loadingDocs ? (
                <div className="py-6 text-center text-slate-400 text-xs">Loading documents...</div>
              ) : storedDocs.length === 0 ? (
                <div className="py-8 text-center space-y-2 border border-slate-100 dark:border-slate-800 rounded-xl bg-slate-50/40 dark:bg-slate-800/30">
                  <Inbox className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">Empty set (0 documents)</p>
                </div>
              ) : (
                <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                  {storedDocs.map((doc) => (
                    <div key={doc._id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold">
                            #{doc.slotPosition || 1}
                          </span>
                          <span className="font-mono font-bold text-teal-700 dark:text-teal-400">{doc.documentNumber}</span>
                          {['Checked Out', 'With Auditor', 'In Transit'].includes(doc.physicalStatus) && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              OUT ({doc.currentHolder?.name || 'Staff'})
                            </span>
                          )}
                        </div>
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{doc.title}</div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canRelocateDocs && (
                          <>
                            <button
                              onClick={() => {
                                setInsertDoc(doc);
                                setInsertLocId(selectedBin._id || selectedBin.id);
                                setInsertPos(doc.slotPosition || 1);
                                setInsertPreview(null);
                              }}
                              className="px-2 py-1 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-[10px] font-semibold border border-slate-200 dark:border-slate-600 cursor-pointer"
                            >
                              Insert Pos
                            </button>
                            <button
                              onClick={() => setMoveDoc(doc)}
                              className="px-2 py-1 text-teal-700 dark:text-teal-300 hover:bg-teal-50 rounded text-[10px] font-semibold border border-teal-200 cursor-pointer"
                            >
                              Relocate
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => navigate(`/documents/${doc._id}`)}
                          className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-white rounded text-[10px] font-semibold cursor-pointer"
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePrintA4Labels(selectedArea)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Set Label
                </button>
                {canManageLocations && storedDocs.length === 0 && (
                  <button
                    onClick={handleDeleteEmptyBin}
                    className="flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Empty Set
                  </button>
                )}
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="px-4 py-1.5 bg-slate-900 dark:bg-orange-600 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: LOCATION GENERATOR WIZARD (PDF Slide 26) */}
      {showWizardModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Aisle-Based Location Generator Wizard</h3>
              </div>
              <button onClick={() => setShowWizardModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Building *</label>
                <input type="text" value={wizardForm.building} onChange={(e) => setWizardForm({ ...wizardForm, building: e.target.value })} className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Room Name *</label>
                <input type="text" value={wizardForm.area} onChange={(e) => setWizardForm({ ...wizardForm, area: e.target.value })} className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Room Code</label>
                <input type="text" value={wizardForm.room} onChange={(e) => setWizardForm({ ...wizardForm, room: e.target.value })} className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Aisle Start (A–G)</label>
                <input type="text" maxLength={1} value={wizardForm.aisleStart} onChange={(e) => setWizardForm({ ...wizardForm, aisleStart: e.target.value.toUpperCase() })} className="w-full px-3 py-1.5 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Aisle End</label>
                <input type="text" maxLength={1} value={wizardForm.aisleEnd} onChange={(e) => setWizardForm({ ...wizardForm, aisleEnd: e.target.value.toUpperCase() })} className="w-full px-3 py-1.5 font-mono uppercase border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Set Capacity</label>
                <input type="number" min="1" max="200" value={wizardForm.defaultCapacity} onChange={(e) => setWizardForm({ ...wizardForm, defaultCapacity: e.target.value })} className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Racks / Aisle</label>
                <input type="number" min="1" max="10" value={wizardForm.racksPerAisle} onChange={(e) => setWizardForm({ ...wizardForm, racksPerAisle: e.target.value })} className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Sections / Rack</label>
                <input type="number" min="1" max="8" value={wizardForm.sectionsPerRack} onChange={(e) => setWizardForm({ ...wizardForm, sectionsPerRack: e.target.value })} className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Sets / Section</label>
                <input type="number" min="1" max="10" value={wizardForm.setsPerSection} onChange={(e) => setWizardForm({ ...wizardForm, setsPerSection: e.target.value })} className="w-full px-3 py-1.5 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
            </div>

            {wizardPreview && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs space-y-2 max-h-36 overflow-y-auto">
                <div className="font-bold text-slate-900 dark:text-white">
                  Preview ({wizardPreview.count} Set coordinates ready to generate):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(wizardPreview.preview || []).slice(0, 18).map((p) => (
                    <span key={p.code} className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
                      {p.setCode}
                    </span>
                  ))}
                  {wizardPreview.count > 18 && <span className="text-slate-400">+{wizardPreview.count - 18} more</span>}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button type="button" onClick={() => handleWizardPreviewOrSave(true)} disabled={wizardLoading} className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold cursor-pointer">
                Preview Codes
              </button>
              <button type="button" onClick={() => handleWizardPreviewOrSave(false)} disabled={wizardLoading} className="px-5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl cursor-pointer">
                {wizardLoading ? 'Generating...' : 'Save Generated Sets'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: INSERT AT POSITION WITH SHIFT PREVIEW (PDF Slide 27) */}
      {insertDoc && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Insert at Position (Auto-Shift Preview)</h3>
              <button onClick={() => setInsertDoc(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleConfirmInsert} className="space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg font-mono font-bold text-orange-700 dark:text-orange-400">
                {insertDoc.documentNumber} — {insertDoc.title}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Target Set</label>
                  <select value={insertLocId} onChange={(e) => setInsertLocId(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white font-mono">
                    {locations.map((l) => <option key={l._id} value={l._id}>{l.setCode || l.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Slot Position</label>
                  <input type="number" min="1" value={insertPos} onChange={(e) => setInsertPos(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Reason *</label>
                <input type="text" required value={insertReason} onChange={(e) => setInsertReason(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>

              <button type="button" onClick={handlePreviewInsert} className="w-full py-1.5 border border-orange-300 bg-orange-50 text-orange-800 font-semibold rounded-lg cursor-pointer">
                Preview Downstream Shifts
              </button>

              {insertPreview && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1 max-h-32 overflow-y-auto">
                  <div className="font-bold">Target: {insertPreview.targetCode} ({insertPreview.shifts?.length || 0} slot shifts)</div>
                  {(insertPreview.shifts || []).map((s) => (
                    <div key={s.documentId} className="font-mono text-[11px]">
                      {s.documentNumber}: {s.oldCode} → <strong>{s.newCode}</strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setInsertDoc(null)} className="px-3.5 py-1.5 border border-slate-300 rounded-lg cursor-pointer">Cancel</button>
                <button type="submit" disabled={isInserting} className="px-4 py-1.5 bg-orange-600 text-white font-semibold rounded-lg cursor-pointer">
                  {isInserting ? 'Applying...' : 'Confirm Insert & Re-label'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: FIND ON MAP */}
      {showSearchModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Locate Aisle, Rack, Section or Set</h3>
              </div>
              <button onClick={() => setShowSearchModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <input
              type="text"
              autoFocus
              placeholder="Search by Set (e.g. A-A1-S1-B), Rack, Department, or Room..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white"
            />
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {locations
                .filter((loc) =>
                  !searchQuery ||
                  (loc.code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (loc.setCode || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (loc.rack || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (loc.area || '').toLowerCase().includes(searchQuery.toLowerCase())
                )
                .slice(0, 12)
                .map((loc) => (
                  <div
                    key={loc._id}
                    onClick={() => {
                      setSelectedPlant(loc.building);
                      handleSelectBin(loc, { name: loc.rack, department: loc.department, bins: [] }, { name: loc.area });
                      setShowSearchModal(false);
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white font-mono">{loc.setCode || loc.code}</div>
                      <div className="text-[11px] text-slate-500">{loc.building} › {loc.area} ({loc.currentOccupancy || 0}/{loc.capacity})</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </div>
                ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: PRINT A4 / SET QR + BARCODE LABELS (PDF Slide 25) */}
      {showLabelsModal && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">A4 Set & Coordinate QR + Barcode Labels</h3>
              </div>
              <button onClick={() => setShowLabelsModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <div className="p-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-3 text-center">
              <div className="inline-block p-3 bg-white border border-slate-200 rounded-xl">
                <QRCodeSVG value={selectedBin?.code || `${selectedPlant}/${activeAreaLabels?.name || 'Vault'}`} size={110} />
              </div>
              <div className="font-mono font-black text-base text-slate-900 dark:text-white">
                {selectedBin?.setCode || `${selectedPlant} › ${activeAreaLabels?.name || 'Vault'}`}
              </div>
              {/* Simulated 1D Barcode Stripes */}
              <div className="flex items-center justify-center gap-0.5 h-8 opacity-80">
                {[3,1,2,4,1,2,1,3,2,1,4,2,1,2,3,1,3,2,1,4,1,2,3].map((w, i) => (
                  <div key={i} className="bg-slate-900 dark:bg-white h-full" style={{ width: `${w}px` }} />
                ))}
              </div>
              <p className="text-[11px] text-slate-500">Large-font Set/Aisle label ready for A4 print sheet.</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowLabelsModal(false)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer">Close</button>
              <button type="button" onClick={() => window.print()} className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg cursor-pointer">Print Labels</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL: RELOCATE DOCUMENT */}
      {moveDoc && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto animate-modal-pop">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Relocate Physical Document</h3>
              </div>
              <button onClick={() => setMoveDoc(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <div className="text-xs bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1">
              <div><strong>Document:</strong> <span className="font-mono font-bold text-teal-700 dark:text-teal-400">{moveDoc.documentNumber}</span></div>
              <div className="truncate"><strong>Title:</strong> {moveDoc.title}</div>
            </div>
            <form onSubmit={handleExecuteMove} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Target Set Coordinate *</label>
                <select
                  required
                  value={targetLocationId}
                  onChange={(e) => setTargetLocationId(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-mono bg-white dark:bg-slate-800 dark:text-white"
                >
                  <option value="">-- Choose destination set --</option>
                  {locations.filter((l) => l._id !== selectedBin?._id && l.status !== 'Full').map((l) => (
                    <option key={l._id} value={l._id}>{l.setCode || l.code} ({l.currentOccupancy}/{l.capacity})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Relocation Reason *</label>
                <textarea required rows="2" value={moveRemarks} onChange={(e) => setMoveRemarks(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:text-white" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setMoveDoc(null)} className="px-3 py-1.5 border border-slate-300 rounded-lg font-semibold cursor-pointer">Cancel</button>
                <button type="submit" disabled={!targetLocationId || isSubmittingMove} className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-semibold rounded-lg disabled:opacity-50 cursor-pointer">
                  {isSubmittingMove ? 'Relocating...' : 'Confirm Relocation'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
