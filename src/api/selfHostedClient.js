const API_BASE = 'http://localhost:3001';

async function request(path, options) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || `Request failed with status ${response.status}`);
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
      return {
        id: 'dev-user',
        full_name: 'Developer',
        email: 'dev@example.com',
        role: 'admin'
      };
    },

    setToken(token) {
      localStorage.setItem('token', token);
    },

    getToken() {
      return localStorage.getItem('token');
    },

    logout() {
      localStorage.removeItem('token');
    },

    redirectToLogin() {
      window.location.href = '/login';
    }
  },

  functions: {
    async invoke(name, payload) {
      return request(`/functions/${name}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload || {})
      });
    }
  },

  integrations: {},
  users: {},
  analytics: {}
};

console.log('SELF HOSTED CLIENT', selfHostedClient);
