import React, { useState } from 'react';
import { Plus, Server, Trash2, X } from 'lucide-react';
import type { StreamProtocol } from '../types/anime';
import { useAppState } from '../context/AppStateContext';

export const ServerManagerModal: React.FC = () => {
  const {
    isServerModalOpen,
    setServerModalOpen,
    customServers,
    addCustomServer,
    removeCustomServer,
    toggleCustomServer,
  } = useAppState();

  const [name, setName] = useState('');
  const [region, setRegion] = useState('Self-Hosted Edge');
  const [protocol, setProtocol] = useState<StreamProtocol>('hls');
  const [audioType, setAudioType] = useState<'SUB' | 'RAW' | 'DUB'>('SUB');
  const [urlTemplate, setUrlTemplate] = useState('');

  if (!isServerModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !urlTemplate.trim()) return;
    addCustomServer({
      name: name.trim(),
      region: region.trim() || 'Custom',
      protocol,
      audioType,
      urlTemplate: urlTemplate.trim(),
      targetAnimeId: null,
      enabled: true,
    });
    setName('');
    setUrlTemplate('');
  };

  return (
    <div
      className="modal-backdrop"
      onClick={() => setServerModalOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Custom Streaming Server Manager"
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Server size={18} color="var(--volt)" />
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: '1.2rem',
                textTransform: 'uppercase',
              }}
            >
              Multi-Server Source Manager
            </h2>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setServerModalOpen(false)}
          >
            <X size={15} /> Close
          </button>
        </div>

        <p style={{ color: 'var(--ink-secondary)', fontSize: '0.85rem', lineHeight: 1.55 }}>
          AnimeHi ships with 4 independent HLS/MP4 CDN nodes + Official PV embeds for automatic
          failover. You can also attach your own licensed or self-hosted HLS (<code>.m3u8</code>),
          MP4, or iframe servers using URL placeholders:{' '}
          <code>{'{anilistId}'}</code>, <code>{'{malId}'}</code>, <code>{'{slug}'}</code>, and{' '}
          <code>{'{episode}'}</code>.
        </p>

        <form onSubmit={handleSubmit} style={{ marginTop: 16 }}>
          <div className="modal-grid-2">
            <div className="form-field">
              <label htmlFor="srv-name">Server Name</label>
              <input
                id="srv-name"
                type="text"
                placeholder="e.g., Self-Hosted Media CDN #1"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="srv-region">Region / Label</label>
              <input
                id="srv-region"
                type="text"
                placeholder="e.g., East Asia"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-grid-2">
            <div className="form-field">
              <label htmlFor="srv-proto">Stream Protocol</label>
              <select
                id="srv-proto"
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as StreamProtocol)}
              >
                <option value="hls">HLS Adaptive (.m3u8)</option>
                <option value="mp4">Direct Video (.mp4 / .webm)</option>
                <option value="embed">Iframe Player Embed</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="srv-audio">Audio Track</label>
              <select
                id="srv-audio"
                value={audioType}
                onChange={(e) => setAudioType(e.target.value as 'SUB' | 'RAW' | 'DUB')}
              >
                <option value="SUB">SUB (Subtitled)</option>
                <option value="DUB">DUB (English Dub)</option>
                <option value="RAW">RAW (Original Broadcast)</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="srv-url">Stream URL or Template</label>
            <input
              id="srv-url"
              type="url"
              placeholder="https://cdn.yourdomain.com/anime/{slug}/ep-{episode}.m3u8"
              value={urlTemplate}
              onChange={(e) => setUrlTemplate(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={14} /> Add Server Node to Failover Priority
          </button>
        </form>

        <div style={{ marginTop: 24 }}>
          <h3
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.76rem',
              textTransform: 'uppercase',
              color: 'var(--ink-secondary)',
              marginBottom: 10,
            }}
          >
            Configured Custom Servers ({customServers.length})
          </h3>

          {customServers.length === 0 ? (
            <div
              style={{
                padding: 14,
                background: 'var(--bg-void)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 4,
                fontSize: '0.8rem',
                color: 'var(--ink-muted)',
              }}
            >
              No custom servers added yet. Built-in 4-node Multi-CDN cluster is active.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {customServers.map((srv) => (
                <div
                  key={srv.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 4,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {srv.name}{' '}
                      <span className="pill" style={{ marginLeft: 6 }}>
                        {srv.protocol.toUpperCase()} • {srv.audioType}
                      </span>
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        color: 'var(--ink-muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {srv.urlTemplate}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => toggleCustomServer(srv.id)}
                    >
                      {srv.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => removeCustomServer(srv.id)}
                      aria-label="Delete server"
                    >
                      <Trash2 size={13} color="var(--vermilion)" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
