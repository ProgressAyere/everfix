import { supabase } from './supabase';

/**
 * Safe query wrapper for Supabase that handles common errors
 * @param {Function} queryFn - The Supabase query function
 * @param {string} operation - Description of the operation for logging
 * @returns {Object} { data, error, success }
 */
export const safeQuery = async (queryFn, operation = 'query') => {
  try {
    const result = await queryFn();
    
    // Handle specific Supabase errors
    if (result.error) {
      // PGRST116 means no rows returned, which is often expected
      if (result.error.code === 'PGRST116') {
        return { data: null, error: null, success: true };
      }
      
      // Log other errors
      console.error(`Supabase ${operation} error:`, result.error);
      return { data: null, error: result.error, success: false };
    }
    
    return { data: result.data, error: null, success: true };
  } catch (error) {
    console.error(`Unexpected error during ${operation}:`, error);
    return { data: null, error, success: false };
  }
};

/**
 * Safe single record query that uses maybeSingle to avoid 406 errors
 * @param {Object} table - Supabase table reference
 * @param {string} columns - Columns to select
 * @param {string} column - Column to filter on
 * @param {any} value - Value to filter by
 * @param {string} operation - Description for logging
 * @returns {Object} { data, error, success }
 */
export const safeSingleQuery = async (table, columns, column, value, operation = 'single query') => {
  return safeQuery(
    () => supabase.from(table).select(columns).eq(column, value).maybeSingle(),
    operation
  );
};

/**
 * Safe multiple records query
 * @param {Object} table - Supabase table reference
 * @param {string} columns - Columns to select
 * @param {string} column - Column to filter on (optional)
 * @param {any} value - Value to filter by (optional)
 * @param {string} operation - Description for logging
 * @returns {Object} { data, error, success }
 */
export const safeMultiQuery = async (table, columns, column = null, value = null, operation = 'multi query') => {
  return safeQuery(
    () => {
      let query = supabase.from(table).select(columns);
      if (column && value !== null) {
        query = query.eq(column, value);
      }
      return query;
    },
    operation
  );
};