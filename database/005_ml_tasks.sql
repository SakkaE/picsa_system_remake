CREATE TABLE ml_tasks (
  id serial PRIMARY KEY,
  task_type varchar(20) NOT NULL,
  status varchar(20) NOT NULL CHECK (status IN ('running','done','failed')),
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone
);

CREATE INDEX idx_ml_tasks_status ON ml_tasks (task_type, status);