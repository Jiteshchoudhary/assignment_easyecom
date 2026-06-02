import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  validateSync,
  Min,
  IsNotEmpty,
} from 'class-validator';

export enum DBType {
  POSTGRES = 'postgres'
}

export class EnvironmentVariables {
  @IsOptional()
  @IsNumber()
  @Min(1)
  PORT = 3000;

  @IsOptional()
  @IsEnum(DBType)
  DB_TYPE: DBType = DBType.POSTGRES;

  @IsNotEmpty()
  @IsString()
  DB_HOST!: string;

  @IsNotEmpty()
  @IsNumber()
  DB_PORT!: number;

  @IsNotEmpty()
  @IsString()
  DB_USERNAME!: string;

  @IsNotEmpty()
  @IsString()
  DB_PASSWORD!: string;

  @IsNotEmpty()
  @IsString()
  DB_DATABASE!: string;

  @IsOptional()
  @IsString()
  URBANEBOLT_BASE_URL = 'https://uat.urbanebolt.in/api/v1';

  @IsNotEmpty()
  @IsString()
  URBANEBOLT_USERNAME!: string;

  @IsNotEmpty()
  @IsString()
  URBANEBOLT_PASSWORD!: string;

  @IsOptional()
  @IsNumber()
  URBANEBOLT_TIMEOUT_MS = 10000;

  @IsOptional()
  @IsNumber()
  URBANEBOLT_RETRIES = 3;

  @IsOptional()
  @IsNumber()
  URBANEBOLT_BACKOFF_FACTOR = 2;

  @IsOptional()
  @IsString()
  URBANEBOLT_CUSTOMER_CODE = 'UEBCUS0008';

  @IsOptional()
  @IsNumber()
  MOCK_COURIER_DELAY_MS = 500;
}

export function validate(config: Record<string, any>) {
  const convertedConfig = {
    ...config,
    PORT: config.PORT ? Number(config.PORT) : undefined,
    DB_PORT: config.DB_PORT ? Number(config.DB_PORT) : undefined,
    URBANEBOLT_TIMEOUT_MS: config.URBANEBOLT_TIMEOUT_MS ? Number(config.URBANEBOLT_TIMEOUT_MS) : undefined,
    URBANEBOLT_RETRIES: config.URBANEBOLT_RETRIES ? Number(config.URBANEBOLT_RETRIES) : undefined,
    URBANEBOLT_BACKOFF_FACTOR: config.URBANEBOLT_BACKOFF_FACTOR ? Number(config.URBANEBOLT_BACKOFF_FACTOR) : undefined,
    MOCK_COURIER_DELAY_MS: config.MOCK_COURIER_DELAY_MS ? Number(config.MOCK_COURIER_DELAY_MS) : undefined,
  };

  const validatedConfig = plainToInstance(
    EnvironmentVariables,
    convertedConfig,
    { enableImplicitConversion: true },
  );

  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    const errorMessages = errors
      .map((err) => {
        const constraints = err.constraints ? Object.values(err.constraints).join(', ') : 'unknown validation error';
        return `  - ${err.property}: ${constraints}`;
      })
      .join('\n');
    throw new Error(`Environment validation failed:\n${errorMessages}`);
  }

  return validatedConfig;
}
