export interface TripoTask {
  id: string;
  status: string;
  error?: string;
  created_at?: string;
  progress?: number;
  result?: {
    model_url?: string;
  };
}

export interface TripoTaskStatusResponse {
  code?: number;
  message?: string;
  status?: string;
  task?: TripoTask;
}

export interface TripoImageToModelRequest {
  model: string;
  input_format: 'auto' | 'image';
  texture: boolean;
  pbr: boolean;
  file?: {
    file_token: string;
  };
  input_image?: string;
  face_limit?: number;
  quad?: boolean;
}

export interface TripoImageToModelResponse {
  code?: number;
  message?: string;
  task_id?: string;
  task?: TripoTask;
}

export interface TripoPollResponse {
  code?: number;
  message?: string;
  task?: TripoTask;
}

export interface UploadImageResponse {
  file_token: string;
  request_id?: string;
}

export interface DownloadModelResult {
  buffer: Buffer;
  modelUrl: string;
}