const API_BASE = 'http://localhost:3001';

function entity(name) {
  return {
    async list(sort, limit) {
      const params = new URLSearchParams();

      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit);

      const response = await fetch(
        `${API_BASE}/entities/${name}?${params}`
      );

      return response.json();
    },

    async filter(filter, sort, limit) {
      const params = new URLSearchParams();

      params.set('filter', JSON.stringify(filter));

      if (sort) params.set('sort', sort);
      if (limit) params.set('limit', limit);

      const response = await fetch(
        `${API_BASE}/entities/${name}?${params}`
      );

      return response.json();
    },

    async create(data) {
      const response = await fetch(
        `${API_BASE}/entities/${name}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data)
        }
      );

      return response.json();
    },

    async update(id, data) {
      const response = await fetch(
        `${API_BASE}/entities/${name}/${id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data)
        }
      );

      return response.json();
    },

    async delete(id) {
      const response = await fetch(
        `${API_BASE}/entities/${name}/${id}`,
        {
          method: 'DELETE'
        }
      );

      return response.json();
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
      const response = await fetch(
        `${API_BASE}/functions/${name}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload || {})
        }
      );

      return response.json();
    }
  },

  integrations: {},
  users: {},
  analytics: {}
};

console.log('SELF HOSTED CLIENT', selfHostedClient);
