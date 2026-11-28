export async function appointmentApi<T>(action: string, body?: unknown): Promise<T> {
  const response = await fetch("https://omeryigitler.com/api/agent?action=appointment-"+encodeURIComponent(action), {
    method: body === undefined ? "GET" : "POST", cache: "no-store", credentials: "include",
    headers: body === undefined ? undefined : {"Content-Type":"application/json"},
    ...(body === undefined ? {} : {body:JSON.stringify(body)})
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok || result.ok !== true) throw new Error(response.status===401?"Renew your Gateway session to access appointments.":result.error||"The appointment request could not be completed.");
  return result as T;
}
