export interface VolumioState {
  status?: string;
  position?: number;
  title?: string;
  artist?: string;
  album?: string;
  albumart?: string;
  uri?: string;
  trackType?: string;
  service?: string;
  seek?: number;
  duration?: number;
  volume?: string | number;
  mute?: boolean;
  random?: boolean;
  repeat?: boolean;
  repeatSingle?: boolean;
  disableUiControls?: boolean;
  disableVolumeControl?: boolean;
  [key: string]: unknown;
}

export interface QueueItem {
  uri?: string;
  service?: string;
  name?: string;
  title?: string;
  artist?: string;
  album?: string;
  type?: string;
  albumart?: string;
  duration?: number;
  trackType?: string;
  [key: string]: unknown;
}

export interface BrowseItem {
  type?: string;
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  uri?: string;
  albumart?: string;
  service?: string;
  name?: string;
  duration?: number;
  [key: string]: unknown;
}

export interface AlbumItem extends BrowseItem {
  title: string;
  artist: string;
  uri: string;
  year?: string;
  albumart?: string;
}

export interface ArtistItem {
  title: string;
  count: number;
}

export interface PlaylistItem {
  title: string;
  uri: string;
  service?: string;
}

export interface RadioItem extends BrowseItem {
  title: string;
  uri: string;
}

export interface BrowseResponse {
  navigation?: {
    lists?: Array<{
      items?: BrowseItem[];
      [key: string]: unknown;
    }>;
  };
}

export interface ReplaceAndPlayResponse {
  response?: string;
  [key: string]: unknown;
}

export interface PotMessage {
  type?: string;
  pan?: number;
  db?: number;
  max?: number;
  [key: string]: unknown;
}

export interface NavMessage {
  type?: string;
  view?: string;
  action?: string;
  [key: string]: unknown;
}

export interface PotToastContent {
  label: string;
  value: string;
  unit: string;
}

export interface VolumioActions {
  toggle: () => Promise<Response | null>;
  next: () => Promise<Response | null>;
  prev: () => Promise<Response | null>;
  playAt: (index: number) => Promise<Response | null>;
  playAlbum: (uri: string) => Promise<boolean>;
  addAlbum: (uri: string) => Promise<boolean>;
  playRadio: (station: RadioItem) => Promise<boolean>;
  addRadio: (station: RadioItem) => Promise<boolean>;
  playPlaylist: (name: string) => Promise<boolean>;
  addPlaylist: (name: string) => Promise<boolean>;
  clearQueue: () => Promise<Response | null>;
  seek: (seconds: number) => Promise<Response | null>;
  setVolume: (value: number) => Promise<Response | null>;
  toggleMute: () => Promise<Response | null>;
  toggleShuffle: () => Promise<Response | null>;
  toggleRepeat: () => Promise<Response | null>;
}
