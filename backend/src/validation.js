// Simple validation helpers. Each validator returns an object of { field: message }.
const STATUSES = ['Pending', 'In Progress', 'Completed'];
const PRIORITIES = ['Low', 'Medium', 'High'];

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';
const isValidDate = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));

function validateProject(body) {
  const errors = {};
  if (isBlank(body.name)) errors.name = 'Project name is required';
  else if (body.name.trim().length > 100) errors.name = 'Name must be 100 characters or less';
  if (body.description !== undefined && typeof body.description !== 'string')
    errors.description = 'Description must be text';
  return errors;
}

function validateDeveloper(body) {
  const errors = {};
  if (isBlank(body.name)) errors.name = 'Developer name is required';
  if (body.email && !/^\S+@\S+\.\S+$/.test(body.email)) errors.email = 'Email is not valid';
  return errors;
}

function validateTask(body) {
  const errors = {};
  if (isBlank(body.title)) errors.title = 'Title is required';
  else if (body.title.trim().length > 150) errors.title = 'Title must be 150 characters or less';
  if (isBlank(body.description)) errors.description = 'Description is required';
  if (!Number.isInteger(Number(body.projectId)) || !body.projectId) errors.projectId = 'Project is required';
  if (!Number.isInteger(Number(body.developerId)) || !body.developerId)
    errors.developerId = 'Assigned developer is required';
  if (!STATUSES.includes(body.status)) errors.status = `Status must be one of: ${STATUSES.join(', ')}`;
  if (!PRIORITIES.includes(body.priority)) errors.priority = `Priority must be one of: ${PRIORITIES.join(', ')}`;
  if (!isValidDate(body.dueDate)) errors.dueDate = 'Due date is required (YYYY-MM-DD)';
  return errors;
}

module.exports = { STATUSES, PRIORITIES, validateProject, validateDeveloper, validateTask };
