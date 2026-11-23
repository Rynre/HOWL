const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? 'http://localhost:3001' : '');

async function request(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      result.error?.message ||
      result.error ||
      result.message ||
      `Request failed with status ${response.status}`
    );
    error.status = response.status;
    error.data = result;
    throw error;
  }

  return result;
}

function addQueryOptions(params, sort, limit) {
  if (sort && typeof sort === 'object' && !Array.isArray(sort)) {
    limit = sort.limit ?? limit;
    sort = sort.sort;
  }

  if (sort) params.set('sort', sort);
  if (limit) params.set('limit', limit);
}

function entity(name) {
  return {
    async list(sort, limit) {
      const params = new URLSearchParams();

      addQueryOptions(params, sort, limit);

      return request(`/entities/${name}?${params}`);
    },

    async filter(filter, sort, limit) {
      const params = new URLSearchParams();

      params.set('filter', JSON.stringify(filter));
      addQueryOptions(params, sort, limit);

      return request(`/entities/${name}?${params}`);
    },

    async create(data) {
      return request(`/entities/${name}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
    },

    async update(id, data) {
      return request(`/entities/${name}/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
    },

    async delete(id) {
      return request(`/entities/${name}/${id}`, {
        method: 'DELETE'
      });
    },

    async bulkCreate(records) {
      return request(`/entities/${name}/bulk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(records)
      });
    },

    async bulkUpdate(records) {
      return request(`/entities/${name}/bulk`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(records)
      });
    },

    subscribe() {
      return () => {};
    }
  };
}

export const selfHostedClient = {
  entities: new Proxy(
    {},
    {
      get(_target, name) {
        return entity(name);
      }
    }
  ),

  auth: {
    async me() {
      const result = await request('/auth/me');
      return result.user;
    },

    async logout() {
      await request('/api/auth/sign-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    },

    async requestPasswordReset(email) {
      return request('/api/auth/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirectTo: `${window.location.origin}/reset-password` }),
      });
    },

    async resetPassword({ token, newPassword }) {
      return request('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
    },

    async changePassword({ currentPassword, newPassword }) {
      return request('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
    },

    async loginViaEmailPassword(email, password) {
      return request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe: true }),
      });
    },

    redirectToLogin() {
      window.location.href = '/login';
    }
  },

  async request(path, options) {
    return request(path, options);
  },

  invitations: {
    async list() {
      return request('/api/invitations');
    },
    async create(payload) {
      return request('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    async resend(inviteId) {
      return request(`/api/invitations/${encodeURIComponent(inviteId)}/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    },
    async revoke(inviteId) {
      return request(`/api/invitations/${encodeURIComponent(inviteId)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
    },
    async lookup(token) {
      return request(`/api/invitations/${encodeURIComponent(token)}`);
    },
    async complete(payload) {
      return request('/api/invitations/claim/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
  },

  functions: {
    async getMyProfile() {
      return request('/functions/getMyProfile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
    },

    async updateMyProfile(payload) {
      return request('/functions/updateMyProfile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {})
      });
    },

    async invoke(name, payload) {
      if (name === 'getMyProfile') return selfHostedClient.functions.getMyProfile();
      if (name === 'updateMyProfile') return selfHostedClient.functions.updateMyProfile(payload);
      return request(`/functions/${name}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload || {})
      });
    }
  },

  integrations: {
    Core: {
      async UploadPrivateFile({ file }) {
        return request('/files', {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
            'X-File-Name': encodeURIComponent(file.name || 'upload')
          },
          body: file
        });
      },

      async CreateFileSignedUrl({ file_uri }) {
        const result = await request(`/files/signed-url?file_uri=${encodeURIComponent(file_uri)}`);
        return {
          ...result,
          signed_url: new URL(result.signed_url, API_BASE).toString()
        };
      }
    }
  },
  users: {},
  analytics: {}
};
