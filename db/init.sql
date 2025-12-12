CREATE USER auth WITH PASSWORD 'changeme';
CREATE USER profile WITH PASSWORD 'changeme';
CREATE USER policy WITH PASSWORD 'changeme';
CREATE USER document WITH PASSWORD 'changeme';
CREATE USER audit WITH PASSWORD 'changeme';

CREATE DATABASE auth OWNER auth;
CREATE DATABASE profile OWNER profile;
CREATE DATABASE policy OWNER policy;
CREATE DATABASE document OWNER document;
CREATE DATABASE audit OWNER audit;

\connect auth
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\connect profile
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\connect policy
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\connect document
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

\connect audit
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
