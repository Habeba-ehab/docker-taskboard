const BASE_PATH = '/api/tasks';

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export async function fetchTasks() {
  const data = await request(BASE_PATH);
  return data.tasks;
}

export async function createTask(title) {
  const data = await request(BASE_PATH, {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
  return data.task;
}

export async function updateTask(id, updates) {
  const data = await request(`${BASE_PATH}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return data.task;
}

export async function deleteTask(id) {
  await request(`${BASE_PATH}/${id}`, {
    method: 'DELETE',
  });
}

