'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Save } from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  ConfirmDeleteButton,
} from '@/components/admin/AdminShared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, api } from '@/lib/api';
import type { Faq, Fasilitas, WebConfig } from '@/types/api';

export default function AdminPengaturanPage() {
  const queryClient = useQueryClient();

  const { data: webConfig } = useQuery({
    queryKey: ['admin', 'settings', 'web-config'],
    queryFn: async () =>
      (await api.get<WebConfig>('/admin/settings/web-config')).data,
  });

  const { data: fasilitas = [] } = useQuery({
    queryKey: ['admin', 'settings', 'fasilitas'],
    queryFn: async () =>
      (await api.get<Fasilitas[]>('/admin/settings/fasilitas')).data,
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ['admin', 'settings', 'faq'],
    queryFn: async () => (await api.get<Faq[]>('/admin/settings/faq')).data,
  });

  // WebConfig draft
  const [totalLap, setTotalLap] = useState<string>('');
  const [jamOpsText, setJamOpsText] = useState<string>('');
  const [minDp, setMinDp] = useState<string>('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Fasilitas Modal
  const [fasOpen, setFasOpen] = useState(false);
  const [editingFas, setEditingFas] = useState<Fasilitas | null>(null);
  const [fasIcon, setFasIcon] = useState('wifi');
  const [fasNama, setFasNama] = useState('');
  const [fasDesc, setFasDesc] = useState('');
  const [savingFas, setSavingFas] = useState(false);

  // FAQ Modal
  const [faqOpen, setFaqOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<Faq | null>(null);
  const [pertanyaan, setPertanyaan] = useState('');
  const [jawaban, setJawaban] = useState('');
  const [savingFaq, setSavingFaq] = useState(false);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await api.put('/admin/settings/web-config', {
        total_lapangan: Number(totalLap || webConfig?.total_lapangan || 4),
        jam_operasional:
          jamOpsText || webConfig?.jam_operasional || '07:00–23:00',
        min_dp_persen: Number(minDp || webConfig?.min_dp_persen || 50),
      });
      toast.success('Web config diperbarui.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'home'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal update.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveFas = async (e: FormEvent) => {
    e.preventDefault();
    setSavingFas(true);
    try {
      const payload = {
        icon: fasIcon.trim(),
        nama: fasNama.trim(),
        deskripsi: fasDesc.trim(),
      };
      if (editingFas) {
        await api.put(`/admin/settings/fasilitas/${editingFas.id}`, payload);
      } else {
        await api.post('/admin/settings/fasilitas', payload);
      }
      toast.success('Fasilitas tersimpan.');
      setFasOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'home'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal simpan.');
    } finally {
      setSavingFas(false);
    }
  };

  const handleSaveFaq = async (e: FormEvent) => {
    e.preventDefault();
    setSavingFaq(true);
    try {
      const payload = {
        pertanyaan: pertanyaan.trim(),
        jawaban: jawaban.trim(),
      };
      if (editingFaq) {
        await api.put(`/admin/settings/faq/${editingFaq.id}`, payload);
      } else {
        await api.post('/admin/settings/faq', payload);
      }
      toast.success('FAQ tersimpan.');
      setFaqOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      await queryClient.invalidateQueries({ queryKey: ['public', 'home'] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Gagal simpan.');
    } finally {
      setSavingFaq(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pengaturan Website SportField"
        description="Atur konfigurasi umum, daftar fasilitas arena, serta pertanyaan FAQ."
      />

      <Tabs defaultValue="config" className="space-y-5">
        <TabsList className="h-11 rounded-2xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
          <TabsTrigger
            value="config"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Web Config
          </TabsTrigger>
          <TabsTrigger
            value="fasilitas"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            Fasilitas ({fasilitas.length})
          </TabsTrigger>
          <TabsTrigger
            value="faq"
            className="cursor-pointer rounded-xl px-4 text-xs font-bold data-active:bg-[#0b63d6] data-active:text-white"
          >
            FAQ ({faqs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config">
          <form
            onSubmit={handleSaveConfig}
            className="max-w-lg space-y-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
          >
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Jumlah Lapangan Tampil
              </Label>
              <Input
                type="number"
                value={totalLap || String(webConfig?.total_lapangan ?? 4)}
                onChange={(e) => setTotalLap(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Teks Jam Operasional
              </Label>
              <Input
                value={jamOpsText || (webConfig?.jam_operasional ?? '')}
                onChange={(e) => setJamOpsText(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Minimal DP (%)</Label>
              <Input
                type="number"
                min={10}
                max={100}
                value={minDp || String(webConfig?.min_dp_persen ?? 50)}
                onChange={(e) => setMinDp(e.target.value)}
              />
            </div>
            <Button type="submit" loading={savingConfig}>
              <Save />
              Simpan Web Config
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="fasilitas" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditingFas(null);
                setFasIcon('wifi');
                setFasNama('');
                setFasDesc('');
                setFasOpen(true);
              }}
            >
              <Plus />
              Tambah Fasilitas
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fasilitas.map((f) => (
              <div
                key={f.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5"
              >
                <div>
                  <p className="font-mono text-[11px] text-[#0b63d6]">
                    icon: {f.icon}
                  </p>
                  <h3 className="mt-1 font-heading text-sm font-bold text-slate-900">
                    {f.nama}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">{f.deskripsi}</p>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      setEditingFas(f);
                      setFasIcon(f.icon);
                      setFasNama(f.nama);
                      setFasDesc(f.deskripsi ?? '');
                      setFasOpen(true);
                    }}
                  >
                    <Edit />
                    Edit
                  </Button>
                  <ConfirmDeleteButton
                    onConfirm={async () => {
                      await api.delete(`/admin/settings/fasilitas/${f.id}`);
                      toast.success('Fasilitas dihapus.');
                      await queryClient.invalidateQueries({
                        queryKey: ['admin', 'settings'],
                      });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="faq" className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                setEditingFaq(null);
                setPertanyaan('');
                setJawaban('');
                setFaqOpen(true);
              }}
            >
              <Plus />
              Tambah FAQ
            </Button>
          </div>
          <div className="space-y-3">
            {faqs.map((faq) => (
              <div
                key={faq.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-start"
              >
                <div>
                  <h3 className="font-heading text-sm font-bold text-slate-900">
                    {faq.pertanyaan}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{faq.jawaban}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      setEditingFaq(faq);
                      setPertanyaan(faq.pertanyaan);
                      setJawaban(faq.jawaban);
                      setFaqOpen(true);
                    }}
                  >
                    <Edit />
                    Edit
                  </Button>
                  <ConfirmDeleteButton
                    onConfirm={async () => {
                      await api.delete(`/admin/settings/faq/${faq.id}`);
                      toast.success('FAQ dihapus.');
                      await queryClient.invalidateQueries({
                        queryKey: ['admin', 'settings'],
                      });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modal Fasilitas */}
      <Dialog open={fasOpen} onOpenChange={setFasOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingFas ? 'Edit Fasilitas' : 'Tambah Fasilitas'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveFas} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Key Icon (wifi/parkir/shower/kantin)</Label>
              <Input
                required
                value={fasIcon}
                onChange={(e) => setFasIcon(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nama Fasilitas</Label>
              <Input
                required
                value={fasNama}
                onChange={(e) => setFasNama(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Deskripsi</Label>
              <Input
                value={fasDesc}
                onChange={(e) => setFasDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFasOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" loading={savingFas}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal FAQ */}
      <Dialog open={faqOpen} onOpenChange={setFaqOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingFaq ? 'Edit FAQ' : 'Tambah FAQ'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveFaq} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Pertanyaan</Label>
              <Input
                required
                value={pertanyaan}
                onChange={(e) => setPertanyaan(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Jawaban</Label>
              <Textarea
                rows={3}
                required
                value={jawaban}
                onChange={(e) => setJawaban(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFaqOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" loading={savingFaq}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
