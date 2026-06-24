export interface HealthLiveResponse {
  status: 'ok';
}

export interface HealthReadyResponse {
  status: 'ok';
  checks: {
    database: 'ok';
  };
}
