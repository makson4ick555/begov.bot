import { supabase } from '../config/supabase.js';

const configCache = new Map();

export async function getGuildConfig(guildId) {
  if (configCache.has(guildId)) {
    return configCache.get(guildId);
  }

  let { data } = await supabase
    .from('guild_config')
    .select('*')
    .eq('guild_id', guildId)
    .maybeSingle();

  if (!data) {
    const defaultRow = { guild_id: guildId, channels: {}, categories: {}, roles: {} };
    const { data: newData, error: insErr } = await supabase
      .from('guild_config')
      .upsert([defaultRow], { onConflict: 'guild_id' })
      .select()
      .single();

    if (insErr) {
      console.error('❌ Ошибка записи в Supabase:', insErr.message);
      return defaultRow;
    }
    data = newData || defaultRow;
  }

  configCache.set(guildId, data);
  return data;
}

export async function updateGuildConfig(guildId, section, key, value) {
  const current = (await getGuildConfig(guildId)) || { guild_id: guildId, channels: {}, categories: {}, roles: {} };
  const updatedSection = { ...(current[section] || {}), [key]: value };

  const payload = {
    guild_id: guildId,
    channels: current.channels || {},
    categories: current.categories || {},
    roles: current.roles || {},
    [section]: updatedSection,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('guild_config')
    .upsert([payload], { onConflict: 'guild_id' })
    .select()
    .single();

  if (error) {
    console.error('❌ Ошибка обновления конфига:', error.message);
    configCache.set(guildId, payload);
    return payload;
  }

  configCache.set(guildId, data);
  return data;
}

export async function getPanelConfig(guildId, panelKey, defaults = {}) {
  const { data } = await supabase
    .from('panels_config')
    .select('*')
    .eq('guild_id', guildId)
    .eq('panel_key', panelKey)
    .maybeSingle();

  if (data) return data;

  const newPanel = {
    guild_id: guildId,
    panel_key: panelKey,
    title: defaults.title || 'Панель управления',
    description: defaults.description || 'Описание не настроено.',
    color: defaults.color || '#5865F2',
    image_url: defaults.image_url || null,
    footer_text: defaults.footer_text || 'Begov Family System',
    extra_data: defaults.extra_data || {}
  };

  const { data: inserted } = await supabase
    .from('panels_config')
    .upsert([newPanel], { onConflict: 'guild_id,panel_key' })
    .select()
    .single();

  return inserted || newPanel;
}

export async function updatePanelConfig(guildId, panelKey, updates) {
  await getPanelConfig(guildId, panelKey);
  const { data } = await supabase
    .from('panels_config')
    .update(updates)
    .eq('guild_id', guildId)
    .eq('panel_key', panelKey)
    .select()
    .single();

  return data;
}

